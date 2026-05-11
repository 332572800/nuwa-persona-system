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

from database import init_db, get_session
from models import Persona, PersonaCreate, PersonaRead, PersonaUpdate, ChatRequest
from settings import OPENAI_BASE_URL, OPENAI_API_KEY, LLM_MODEL

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "data", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="AI Persona System", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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

        # Run the three-node distillation pipeline
        skill_content = distill_pipeline(saved_paths, name)

        # Persist the persona
        persona = Persona(name=name, description=description, skill_content=skill_content)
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

    client = OpenAI(base_url=OPENAI_BASE_URL, api_key=OPENAI_API_KEY)
    messages = [
        {"role": "system", "content": persona.skill_content},
    ]
    for m in body.messages:
        messages.append({"role": m.role, "content": m.content})

    stream = client.chat.completions.create(
        model=LLM_MODEL,
        messages=messages,
        temperature=0.7,
        max_tokens=16384,
        stream=True,
    )

    def generate():
        for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield f"data: {json.dumps({'content': delta.content})}\n\n"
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
