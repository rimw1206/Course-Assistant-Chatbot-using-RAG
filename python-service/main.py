"""FastAPI Application - Main Entry Point"""

import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import routers
from api.routers import chat_router, document_router, quiz_router, health_router

# Import core services for startup initialization
from core.embeddings import get_doc_embeddings, get_query_embeddings
from core.database import get_chroma_client
import memory_helper as mem

# ==================== INIT APP ====================
app = FastAPI(title="Course Assistant ChatBot - RAG Service", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
from pydantic import BaseModel
from typing import Optional

class GenerateQuizRequest(BaseModel):
    collection_name: str
    num_questions: int = 5
    topic: str = ""
    difficulty: str = "medium"
    model_name: str = "gemini-2.0-flash"
    class_id: Optional[str] = None

@app.on_event("startup")
def preload_memory_runtime():
    """Preload embeddings and database on startup."""
    start_ts = time.perf_counter()
    try:
        print("[startup] Preloading core services...")
        get_doc_embeddings()
        get_query_embeddings()
        get_chroma_client()
        mem.get_doc_embeddings()
        mem.get_query_embeddings()
        mem.get_chroma_client()
        elapsed_ms = int((time.perf_counter() - start_ts) * 1000)
        print(f"[startup] Core services preloaded in {elapsed_ms}ms")
    except Exception as e:
        elapsed_ms = int((time.perf_counter() - start_ts) * 1000)
        print(f"[startup] Preload failed after {elapsed_ms}ms: {e}")


# ==================== REGISTER ROUTERS ====================
app.include_router(health_router.router)
app.include_router(chat_router.router)
app.include_router(document_router.router)
app.include_router(quiz_router.router)


# ==================== RUN ==================
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8001)


DIFFICULTY_INSTRUCTION = {
    "easy":   "Câu hỏi ở mức cơ bản, kiểm tra hiểu biết nền tảng. Tránh đánh lừa.",
    "medium": "Câu hỏi ở mức trung bình, yêu cầu hiểu khái niệm và áp dụng.",
    "hard":   "Câu hỏi ở mức nâng cao, yêu cầu phân tích sâu hoặc so sánh.",
}

QUIZ_SYSTEM_PROMPT = """Bạn là một chuyên gia ra đề thi. Nhiệm vụ của bạn là tạo câu hỏi trắc nghiệm chính xác, rõ ràng, dựa HOÀN TOÀN vào nội dung tài liệu được cung cấp.

Quy tắc bắt buộc:
1. Mỗi câu hỏi phải có ĐÚNG 4 lựa chọn (A, B, C, D).
2. Chỉ có DUY NHẤT 1 đáp án đúng.
3. Các đáp án sai phải hợp lý, không quá dễ loại trừ.
4. KHÔNG bịa câu hỏi ngoài nội dung tài liệu.
5. Trả về JSON hợp lệ theo định dạng yêu cầu — KHÔNG có markdown, KHÔNG có lời dẫn nhập."""


@app.post("/generate-quiz")
async def generate_quiz(req: GenerateQuizRequest):
    """
    Sinh câu hỏi trắc nghiệm từ tài liệu trong ChromaDB.
    Trả về: { "questions": [ { question, options, answer, explanation }, ... ] }
    """
    difficulty = req.difficulty if req.difficulty in DIFFICULTY_INSTRUCTION else "medium"
    topic_hint = f'Tập trung vào chủ đề: "{req.topic}".' if req.topic.strip() else "Bao quát nội dung tổng thể của tài liệu."
    diff_hint  = DIFFICULTY_INSTRUCTION[difficulty]

    # ── 1. Lấy ngữ cảnh từ RAG ──────────────────────────────────
    query = req.topic.strip() or "nội dung tổng quan tài liệu"
    try:
        vector_db = get_vector_db(req.collection_name)
        docs = retrieve_documents(vector_db, query, k=12, class_id=req.class_id or None)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi truy vấn ChromaDB: {e}")

    if not docs:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài liệu phù hợp trong collection. Hãy tải tài liệu lên trước.")

    context = "\n\n".join(
        f"[Tài liệu {i+1}] {doc.page_content}"
        for i, doc in enumerate(docs)
    )

    # ── 2. Gọi LLM sinh câu hỏi ─────────────────────────────────
    user_prompt = f"""Dựa vào các tài liệu sau, hãy sinh {req.num_questions} câu hỏi trắc nghiệm.

{topic_hint}
Độ khó: {diff_hint}

TÀI LIỆU:
{context}

Trả về JSON theo đúng cấu trúc sau (không có markdown, không có text ngoài JSON):
{{
  "questions": [
    {{
      "question": "Nội dung câu hỏi?",
      "options": ["Lựa chọn A", "Lựa chọn B", "Lựa chọn C", "Lựa chọn D"],
      "answer": 0,
      "explanation": "Giải thích ngắn gọn tại sao đáp án đúng."
    }}
  ]
}}

Lưu ý: "answer" là chỉ số (0=A, 1=B, 2=C, 3=D) của đáp án đúng."""

    try:
        llm = ChatGoogleGenerativeAI(
            model=req.model_name,
            temperature=0.4,
            streaming=False,
        )
        raw = llm.invoke([
            {"role": "system", "content": QUIZ_SYSTEM_PROMPT},
            {"role": "user",   "content": user_prompt},
        ])
        content = raw.content
        if isinstance(content, list):
            content = "".join(item if isinstance(item, str) else item.get("text", "") for item in content)
        content = str(content).strip()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Lỗi gọi LLM: {e}")

    # ── 3. Parse JSON ─────────────────────────────────────────────
    # Bóc bỏ markdown code fence nếu model trả về ```json ... ```
    content = re.sub(r"^```(?:json)?\s*", "", content)
    content = re.sub(r"\s*```$", "", content)

    try:
        parsed = json.loads(content)
        questions = parsed.get("questions", [])
    except json.JSONDecodeError as e:
        raise HTTPException(status_code=502, detail=f"LLM trả về JSON không hợp lệ: {e}\nRaw: {content[:300]}")

    # ── 4. Validate từng câu ─────────────────────────────────────
    validated = []
    for i, q in enumerate(questions):
        if not isinstance(q.get("options"), list) or len(q["options"]) != 4:
            continue
        answer = q.get("answer")
        if not isinstance(answer, int) or answer not in [0, 1, 2, 3]:
            continue
        if not str(q.get("question", "")).strip():
            continue
        validated.append({
            "question":    str(q["question"]).strip(),
            "options":     [str(o).strip() for o in q["options"]],
            "answer":      answer,
            "explanation": str(q.get("explanation", "")).strip(),
        })

    if not validated:
        raise HTTPException(status_code=502, detail="LLM không sinh được câu hỏi hợp lệ. Thử lại hoặc đổi chủ đề.")

    return {"questions": validated}


# ================== RUN ==================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)