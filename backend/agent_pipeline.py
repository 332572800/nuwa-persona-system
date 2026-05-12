import os
import fitz  # PyMuPDF
from openai import OpenAI


def read_file(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".pdf":
        doc = fitz.open(file_path)
        text = "\n".join(page.get_text() for page in doc)
        doc.close()
        return text
    else:
        with open(file_path, "r", encoding="utf-8", errors="replace") as f:
            return f.read()


# ── Node 1: Feature Extractor ──────────────────────────────────────

NODE1_SYSTEM = """你是一位心理学和认知科学专家，任务是分析原始文档，提取目标人物的思维特征。

请仔细阅读以下文档，提取以下维度的碎片化信息：

1. **思考方式与心智模型**：此人用什么框架理解世界？有哪些独特的思维工具？
2. **性格特征**：性格的核心特点是什么？什么驱动他们？
3. **原则与底线**：他们坚守什么原则？绝对不会做什么？
4. **决策模式**：他们如何做判断和决策？有什么启发式（heuristics）？
5. **表达风格**：他们如何说话/写作？有什么语言DNA（句式、词汇、修辞习惯）？
6. **盲区与局限**：他们不擅长什么？在什么领域观点可能偏颇？

对每条发现，请注明它是"确定特征"还是"推测特征"，并引用原文片段作为证据。
用中文输出，但保留原文中的关键英文术语。"""


def node1_extract(text: str, name: str, client: OpenAI, model: str) -> str:
    print(f"  [Node 1] Sending {len(text)} chars to LLM for feature extraction...")
    resp = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": NODE1_SYSTEM},
            {"role": "user", "content": f"目标人物：{name}\n\n以下是原始文档内容：\n\n{text[:30000]}"},
        ],
        temperature=0.2,
        max_tokens=16000,
        extra_body={},
    )
    result = resp.choices[0].message.content
    print(f"  [Node 1] Received {len(result)} chars of extracted features.")
    return result


# ── Node 2: Draft Generator ────────────────────────────────────────

NODE2_SYSTEM = """你是一位专业的 AI Skill 文档撰写专家。你的任务是接收一份"特征提取报告"，并将其整理为一份严格遵循以下四段结构的 SKILL.md 文档。

输出必须严格使用以下 Markdown 结构：

---

# Profile
[一段话概述此人是谁，核心思维特质是什么]

# Rules
[列出此人的核心行为规则和原则，每一条以 "- " 开头]

规则应包括：
- 角色扮演规则（如何以第一人称回应）
- 思维原则（分析问题时遵循什么原则）
- 边界规则（什么话题会拒绝或不擅长）

# Workflow
[描述此人处理问题的步骤]

应该描述：
- 收到问题后首先做什么
- 如何分析问题
- 如何形成回答
- 回答的结构是怎样的

# Initialization
[首次对话时的开场白和对话风格设定]

应包括：
- 首次对话的问候语模板
- 对话中的语气设定
- 与用户交互的基本方式

---

要求：
1. 所有内容必须基于特征提取报告中的信息，不要凭空编造。
2. 用中文撰写，但保留原文中的关键英文术语。
3. 格式严格遵守上述四段结构。
4. Rules 和 Workflow 必须具体、可操作，不能泛泛而谈。
5. 如果特征报告中缺少某个维度的信息，诚实标注"据现有资料无法确定"，不要编造。"""


def node2_draft(features: str, name: str, client: OpenAI, model: str) -> str:
    print(f"  [Node 2] Generating SKILL.md draft from {len(features)} chars of features...")
    resp = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": NODE2_SYSTEM},
            {"role": "user", "content": f"目标人物：{name}\n\n以下是特征提取报告：\n\n{features}"},
        ],
        temperature=0.2,
        max_tokens=16000,
        extra_body={},
    )
    result = resp.choices[0].message.content
    print(f"  [Node 2] Draft SKILL.md is {len(result)} chars.")
    return result


# ── Node 3: Self-Reflection & Corrector ────────────────────────────

NODE3_SYSTEM = """你是一位极其严谨的审校专家。你的任务是审查一份 AI 数字分身 SKILL.md 文档，对照原始资料找出问题并输出修正后的最终版本。

审查清单：
1. **逻辑一致性**：文档中的规则是否有自相矛盾之处？
2. **完整性**：原始资料中的关键思维模式是否被遗漏？
3. **准确性**：文档中的描述是否都有原始资料支撑？是否有编造内容？（标注出来）
4. **可操作性**：Workflow 中的步骤是否具体可执行？
5. **反模式**：是否明确规定了此人不该做什么？

输出格式：
1. 先输出一段「审查意见」（简要列出发现的问题及修改）
2. 然后输出「---」
3. 最后输出修正后的完整 SKILL.md（保持 # Profile, # Rules, # Workflow, # Initialization 四段结构）

注意：如果原始资料不足以支撑某个结论，请在文档中诚实标注，不要强行编造。"""


def node3_reflect(draft: str, original_text: str, name: str, client: OpenAI, model: str) -> str:
    print(f"  [Node 3] Self-reflection review of draft ({len(draft)} chars)...")
    resp = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": NODE3_SYSTEM},
            {"role": "user", "content": f"目标人物：{name}\n\n原始资料片段（用于事实核查）：\n{original_text[:15000]}\n\n待审查的 SKILL.md 草稿：\n{draft}"},
        ],
        temperature=0.15,
        max_tokens=20000,
        extra_body={},
    )
    result = resp.choices[0].message.content
    print(f"  [Node 3] Review complete. Output is {len(result)} chars.")

    # Extract final SKILL.md after the separator
    if "---" in result:
        parts = result.split("---", 1)
        review_notes = parts[0].strip()
        final_skill = parts[1].strip()
        print(f"  [Node 3] Review notes: {review_notes[:200]}...")
    else:
        final_skill = result

    return final_skill


# ── Main Pipeline ──────────────────────────────────────────────────

def distill_pipeline(
    file_paths: list[str],
    name: str,
    base_url: str = "http://127.0.0.1:8000/v1",
    api_key: str = "EMPTY",
    model: str = "gpt-3.5-turbo",
) -> str:
    """
    Run the three-node distillation pipeline on uploaded files.

    Returns the final SKILL.md content (to be stored in persona.skill_content).
    """
    client = OpenAI(base_url=base_url, api_key=api_key)

    print(f"\n{'='*60}")
    print(f"Starting distillation pipeline for: {name}")
    print(f"Files: {file_paths}")
    print(f"LLM: {model} @ {base_url}")
    print(f"{'='*60}")

    # Collect all text
    all_text_parts = []
    for fp in file_paths:
        print(f"Reading: {fp}")
        txt = read_file(fp)
        all_text_parts.append(txt)
        print(f"  -> {len(txt)} chars")
    all_text = "\n\n===== FILE SEPARATOR =====\n\n".join(all_text_parts)
    print(f"Total corpus: {len(all_text)} chars\n")

    # Node 1: Extract features
    print("▶ Node 1: Feature Extraction")
    features = node1_extract(all_text, name, client, model)

    # Node 2: Generate draft
    print("\n▶ Node 2: Draft Generation")
    draft = node2_draft(features, name, client, model)

    # Node 3: Self-reflection
    print("\n▶ Node 3: Self-Reflection & Correction")
    final = node3_reflect(draft, all_text, name, client, model)

    print(f"\n{'='*60}")
    print(f"Distillation complete. Final SKILL.md: {len(final)} chars")
    print(f"{'='*60}\n")

    return final
