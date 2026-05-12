import os
import shutil
import tempfile
import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select
from openai import OpenAI

from database import init_db, get_session, get_settings_dict
from models import (
    Persona, PersonaCreate, PersonaRead, PersonaUpdate,
    SystemSetting, SystemSettingsRead, SystemSettingsUpdate,
    ChatRequest,
)

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "data", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="AI Persona System", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Settings ────────────────────────────────────────────────────────

@app.get("/api/settings", response_model=SystemSettingsRead)
def get_settings(session: Session = Depends(get_session)):
    d = get_settings_dict(session)
    return SystemSettingsRead(**d)


@app.put("/api/settings", response_model=SystemSettingsRead)
def update_settings(body: SystemSettingsUpdate, session: Session = Depends(get_session)):
    for key, val in body.model_dump(exclude_unset=True).items():
        row = session.get(SystemSetting, key)
        if row:
            row.value = val or ""
        else:
            session.add(SystemSetting(key=key, value=val or ""))
    session.commit()
    d = get_settings_dict(session)
    return SystemSettingsRead(**d)


# ─── CRUD: Personas ────────────────────────────────────────────────

@app.get("/api/personas", response_model=list[PersonaRead])
def list_personas(session: Session = Depends(get_session)):
    return session.exec(select(Persona)).all()


@app.post("/api/personas", response_model=PersonaRead, status_code=201)
def create_persona(body: PersonaCreate, session: Session = Depends(get_session)):
    persona = Persona.model_validate(body)
    session.add(persona)
    session.commit()
    session.refresh(persona)
    return persona


@app.get("/api/personas/{persona_id}", response_model=PersonaRead)
def get_persona(persona_id: str, session: Session = Depends(get_session)):
    persona = session.get(Persona, persona_id)
    if not persona:
        raise HTTPException(status_code=404, detail="Persona not found")
    return persona


@app.put("/api/personas/{persona_id}", response_model=PersonaRead)
def update_persona(persona_id: str, body: PersonaUpdate, session: Session = Depends(get_session)):
    persona = session.get(Persona, persona_id)
    if not persona:
        raise HTTPException(status_code=404, detail="Persona not found")
    for key, val in body.model_dump(exclude_unset=True).items():
        setattr(persona, key, val)
    session.add(persona)
    session.commit()
    session.refresh(persona)
    return persona


@app.delete("/api/personas/{persona_id}", status_code=204)
def delete_persona(persona_id: str, session: Session = Depends(get_session)):
    persona = session.get(Persona, persona_id)
    if not persona:
        raise HTTPException(status_code=404, detail="Persona not found")
    session.delete(persona)
    session.commit()


# ─── Distillation ───────────────────────────────────────────────────

@app.post("/api/distill", response_model=PersonaRead, status_code=201)
def distill_persona(
    name: str = Form(...),
    description: str = Form(""),
    files: list[UploadFile] = File(...),
    session: Session = Depends(get_session),
):
    from agent_pipeline import distill_pipeline

    settings = get_settings_dict(session)

    # Save uploaded files to a temp subdirectory
    batch_dir = tempfile.mkdtemp(dir=UPLOAD_DIR)
    saved_paths: list[str] = []
    try:
        for f in files:
            safe_name = f.filename or "upload.bin"
            dest = os.path.join(batch_dir, safe_name)
            with open(dest, "wb") as buffer:
                shutil.copyfileobj(f.file, buffer)
            saved_paths.append(dest)

        # Run the three-node distillation pipeline with configured settings
        skill_content = distill_pipeline(
            saved_paths,
            name,
            base_url=settings["distill_base_url"],
            api_key=settings["distill_api_key"],
            model=settings["distill_model"],
        )

        # Persist the persona with model info
        persona = Persona(
            name=name,
            description=description,
            skill_content=skill_content,
            distill_model=settings["distill_model"],
        )
        session.add(persona)
        session.commit()
        session.refresh(persona)
        return persona
    finally:
        shutil.rmtree(batch_dir, ignore_errors=True)


# ─── Chat ───────────────────────────────────────────────────────────

@app.post("/api/chat")
def chat(body: ChatRequest, session: Session = Depends(get_session)):
    persona = session.get(Persona, body.persona_id)
    if not persona:
        raise HTTPException(status_code=404, detail="Persona not found")
    if not persona.skill_content:
        raise HTTPException(status_code=400, detail="Persona has no skill_content")

    settings = get_settings_dict(session)
    client = OpenAI(base_url=settings["chat_base_url"], api_key=settings["chat_api_key"])
    model = settings["chat_model"]

    # Get the last user message
    user_msg = body.messages[-1].content if body.messages else ""

    # ── Phase 1: Search Decision ─────────────────────────────────
    search_results_text = ""
    search_query = ""
    try:
        decision_resp = client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "判断用户问题是否需要联网搜索。只输出JSON，不要其他内容。\n"
                        "需要搜索：实时数据、最新新闻、当前事件、事实核查、日期敏感。\n"
                        "不需要搜索：哲学讨论、个人建议、通用知识、思维框架。\n"
                        '输出格式：{"need_search": true, "query": "关键词"} 或 {"need_search": false, "query": ""}'
                    ),
                },
                {"role": "user", "content": user_msg},
            ],
            temperature=0.1,
            max_tokens=256,
            extra_body={"chat_template_kwargs": {"enable_thinking": False}},
        )
        decision_text = decision_resp.choices[0].message.content or "{}"
        # Parse the JSON decision
        decision_text = decision_text.strip()
        if "```" in decision_text:
            decision_text = decision_text.split("```")[1].split("```")[0]
        if decision_text.startswith("json"):
            decision_text = decision_text[4:]
        import re
        need_match = re.search(r'"need_search"\s*:\s*(true|false)', decision_text, re.IGNORECASE)
        query_match = re.search(r'"query"\s*:\s*"([^"]*)"', decision_text)
        need_search = need_match and need_match.group(1).lower() == "true"
        search_query = query_match.group(1) if query_match else ""
    except Exception as e:
        print(f"  [Search Decision] Error: {e}")
        need_search = False

    # ── Phase 2: Web Search (if needed) ───────────────────────────
    search_results = []
    if need_search and search_query:
        print(f"  [Search] Query: {search_query}")
        from web_search import search_web
        search_results = search_web(search_query, max_results=5)
        print(f"  [Search] Found {len(search_results)} results")

    # ── Phase 3: Main Answer ──────────────────────────────────────
    system_content = persona.skill_content
    if search_results:
        # Format search results for the LLM prompt
        lines = ["【联网搜索结果】"]
        for i, r in enumerate(search_results, 1):
            lines.append(f"{i}. {r['title']}: {r['body']}")
        system_content += (
            "\n\n---\n\n"
            + "\n".join(lines)
            + "\n\n---\n"
            + "请结合以上联网搜索结果，用你的人物设定和思维框架来回答用户的问题。"
            + "回答中引用具体信息时，请标注来源序号[1][2]等。"
        )

    chat_messages = [{"role": "system", "content": system_content}]
    for m in body.messages:
        chat_messages.append({"role": m.role, "content": m.content})

    stream = client.chat.completions.create(
        model=model,
        messages=chat_messages,
        temperature=0.7,
        max_tokens=16384,
        stream=True,
    )

    def generate():
        # Send search status + results
        if search_results:
            yield f"data: {json.dumps({'type': 'search_start', 'query': search_query, 'count': len(search_results)})}\n\n"
            for r in search_results:
                yield f"data: {json.dumps({'type': 'search_result', 'title': r['title'], 'body': r['body'], 'href': r['href']})}\n\n"
            yield f"data: {json.dumps({'type': 'search_end'})}\n\n"

        # Stream answer with reasoning
        reasoning_open = False
        for chunk in stream:
            delta = chunk.choices[0].delta
            # Send reasoning content if available
            if hasattr(delta, 'reasoning') and delta.reasoning:
                if not reasoning_open:
                    yield f"data: {json.dumps({'type': 'reasoning_start'})}\n\n"
                    reasoning_open = True
                yield f"data: {json.dumps({'type': 'reasoning', 'content': delta.reasoning})}\n\n"
            if reasoning_open and delta.content:
                # End of reasoning, start of content
                yield f"data: {json.dumps({'type': 'reasoning_end'})}\n\n"
                reasoning_open = False
            if delta.content:
                yield f"data: {json.dumps({'type': 'content', 'text': delta.content})}\n\n"
        if reasoning_open:
            yield f"data: {json.dumps({'type': 'reasoning_end'})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


# ─── Static Frontend ─────────────────────────────────────────────────

FRONTEND_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.isdir(FRONTEND_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIR, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        file_path = os.path.join(FRONTEND_DIR, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8080, reload=True, reload_dirs=[os.path.dirname(__file__)])
