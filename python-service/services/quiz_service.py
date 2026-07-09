"""Quiz Service - Quiz generation from document context."""

import re
import json
from fastapi import HTTPException
from models.schemas import GenerateQuizRequest
from core.llm import get_llm
from services.rag_service import retrieve_documents
from core.database import get_vector_db


DIFFICULTY_INSTRUCTION = {
    "easy": "Câu hỏi ở mức cơ bản, kiểm tra hiểu biết nền tảng. Tránh đánh lừa.",
    "medium": "Câu hỏi ở mức trung bình, yêu cầu hiểu khái niệm và áp dụng.",
    "hard": "Câu hỏi ở mức nâng cao, yêu cầu phân tích sâu hoặc so sánh.",
}

QUIZ_SYSTEM_PROMPT = """Bạn là một chuyên gia ra đề thi. Nhiệm vụ của bạn là tạo câu hỏi trắc nghiệm chính xác, rõ ràng, dựa HOÀN TOÀN vào nội dung tài liệu được cung cấp.

Quy tắc bắt buộc:
1. Mỗi câu hỏi phải có ĐÚNG 4 lựa chọn (A, B, C, D).
2. Chỉ có DUY NHẤT 1 đáp án đúng.
3. Các đáp án sai phải hợp lý, không quá dễ loại trừ.
4. KHÔNG bịa câu hỏi ngoài nội dung tài liệu.
5. Trả về JSON hợp lệ theo định dạng yêu cầu — KHÔNG có markdown, KHÔNG có lời dẫn nhập."""


def generate_quiz(req: GenerateQuizRequest) -> dict:
    """
    Generate quiz questions from documents in ChromaDB.

    Args:
        req: GenerateQuizRequest with collection, num_questions, topic, difficulty, class_id

    Returns:
        Dict with "questions" list containing question objects

    Raises:
        HTTPException if ChromaDB query or LLM fails
    """
    difficulty = (
        req.difficulty
        if req.difficulty in DIFFICULTY_INSTRUCTION
        else "medium"
    )
    topic_hint = (
        f'Tập trung vào chủ đề: "{req.topic}".'
        if req.topic.strip()
        else "Bao quát nội dung tổng thể của tài liệu."
    )
    diff_hint = DIFFICULTY_INSTRUCTION[difficulty]

    # Step 1: Get context from RAG
    query = req.topic.strip() or "nội dung tổng quan tài liệu"
    try:
        vector_db = get_vector_db(req.collection_name)
        docs = retrieve_documents(
            vector_db, query, k=12, class_id=req.class_id or None
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Lỗi truy vấn ChromaDB: {e}"
        )

    if not docs:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy tài liệu phù hợp trong collection. Hãy tải tài liệu lên trước.",
        )

    context = "\n\n".join(
        f"[Tài liệu {i+1}] {doc.page_content}" for i, doc in enumerate(docs)
    )

    # Step 2: Call LLM to generate questions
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
        llm = get_llm(req.model_name, streaming=False, temperature=0.4)
        raw = llm.invoke(
            [
                {"role": "system", "content": QUIZ_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt},
            ]
        )
        content = raw.content
        if isinstance(content, list):
            content = "".join(
                item if isinstance(item, str) else item.get("text", "")
                for item in content
            )
        content = str(content).strip()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Lỗi gọi LLM: {e}")

    # Step 3: Parse JSON response
    # Strip markdown code fence if present
    content = re.sub(r"^```(?:json)?\s*", "", content)
    content = re.sub(r"\s*```$", "", content)

    try:
        parsed = json.loads(content)
        questions = parsed.get("questions", [])
    except json.JSONDecodeError as e:
        raise HTTPException(
            status_code=502,
            detail=f"LLM returned invalid JSON: {e}\nRaw: {content[:300]}",
        )

    # Step 4: Validate each question
    validated = []
    for i, q in enumerate(questions):
        if not isinstance(q.get("options"), list) or len(q["options"]) != 4:
            continue
        answer = q.get("answer")
        if not isinstance(answer, int) or answer not in [0, 1, 2, 3]:
            continue
        if not str(q.get("question", "")).strip():
            continue
        validated.append(
            {
                "question": str(q["question"]).strip(),
                "options": [str(o).strip() for o in q["options"]],
                "answer": answer,
                "explanation": str(q.get("explanation", "")).strip(),
            }
        )

    if not validated:
        raise HTTPException(
            status_code=502,
            detail="LLM failed to generate valid questions. Try again or change topic.",
        )

    return {"questions": validated}
