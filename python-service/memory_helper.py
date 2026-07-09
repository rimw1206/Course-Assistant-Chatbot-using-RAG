
"""Hybrid Memory Service - Chat history storage, semantic search, and message compression."""

import os
import requests
from langchain_community.vectorstores.chroma import Chroma

# Import from core infrastructure instead of defining locally
from core.config import (
    CHROMA_HOST,
    CHROMA_PORT,
    EMBEDDING_MODEL_NAME,
    EMBEDDING_DIMENSION,
    COMPRESSION_THRESHOLD,
    BUFFER_SIZE,
    SEMANTIC_TOP_K,
    BACKEND_INTERNAL_URL,
    INTERNAL_API_SECRET,
    CHAT_HISTORY_COLLECTION,
    SUMMARIZE_MODEL,
)
from core.embeddings import SafeGoogleEmbeddings, get_doc_embeddings, get_query_embeddings
from core.database import get_chroma_client
from core.llm import get_summarizer_llm

# ── SINGLETONS (eager init — load 1 lần duy nhất khi container start) ──

# ── CORE FUNCTIONS ──────────────────────────────────────────────────

def store_message_vector(
    session_id: str, class_id: str, user_id: str, role: str, content: str
):
    """
    Nhúng và lưu một tin nhắn vào ChromaDB collection chat_history.
    Metadata: session_id, class_id, user_id, role
    """
    try:
        # Khi lưu tin nhắn vào db, xem nó như là 1 đoạn document cần retrieval
        vs = Chroma(
            client=get_chroma_client(),
            collection_name=CHAT_HISTORY_COLLECTION,
            embedding_function=get_doc_embeddings(),
        )
        vs.add_texts(
            texts=[content],
            metadatas=[
                {
                    "session_id": session_id,
                    "class_id": class_id,
                    "user_id": user_id,
                    "role": role,
                }
            ],
        )
    except Exception as e:
        print(f"[MemoryHelper] store_message_vector error: {e}")


def search_chat_memory(
    query: str, class_id: str, top_k: int = SEMANTIC_TOP_K
) -> list[str]:
    """
    Semantic Search trong collection chat_history, lọc theo class_id.
    Trả về danh sách các đoạn hội thoại liên quan (dạng string).
    """
    try:
        # Khi search, sử dụng query embeddings chuyên biệt
        vs = Chroma(
            client=get_chroma_client(),
            collection_name=CHAT_HISTORY_COLLECTION,
            embedding_function=get_query_embeddings(),
        )
        results = vs.similarity_search(
            query,
            k=top_k,
            filter={"class_id": class_id},
        )
        return [doc.page_content for doc in results]
    except Exception as e:
        print(f"[MemoryHelper] search_chat_memory error: {e}")
        return []


def summarize_history(messages: list[dict], current_summary: str = "") -> str:
    """Summarize conversation history using LLM."""
    if not messages:
        return current_summary

    convo_text = "\n".join(
        f"{'Người dùng' if m['role'] == 'user' else 'Trợ lý'}: {m['content']}"
        for m in messages
    )

    prev_section = ""
    if current_summary:
        prev_section = f"""TÓM TẮT TRƯỚC ĐÓ:
{current_summary}

"""

    prompt = f"""{prev_section}HỘI THOẠI CẦN NÉN:
{convo_text}

Hãy tạo một bản tóm tắt CÔ ĐỌNG (tối đa 200 từ) ghi lại:
- Các chủ đề & câu hỏi chính đã bàn luận
- Các kết luận hoặc thông tin quan trọng đã nêu
- Bất kỳ thuật ngữ kỹ thuật hoặc khái niệm nổi bật nào

Viết bản tóm tắt bằng tiếng Việt, không có lời dẫn nhập."""

    try:
        llm = get_summarizer_llm()
        result = llm.invoke(prompt)
        content = result.content
        if isinstance(content, list):
            content = "".join(
                item if isinstance(item, str) else item.get("text", "")
                for item in content
            )
        return str(content).strip()
    except Exception as e:
        print(f"[MemoryHelper] summarize_history error: {e}")
        return current_summary


def update_session_summary_callback(
    session_id: str, summary: str, summarized_count: int
):
    """
    Gọi ngược về NodeJS Backend để persist summary vào MongoDB.
    Chạy trong thread riêng để không block stream.
    """
    try:
        url = f"{BACKEND_INTERNAL_URL}/api/internal/sessions/{session_id}/summary"
        headers = {
            "x-internal-secret": INTERNAL_API_SECRET,
            "Content-Type": "application/json",
        }
        res = requests.put(
            url,
            headers=headers,
            json={"summary": summary, "summarizedCount": summarized_count},
            timeout=5,
        )
        print(f"[MemoryHelper] Summary callback -> {res.status_code}")
    except Exception as e:
        print(f"[MemoryHelper] update_session_summary_callback error: {e}")


def should_compress(history: list[dict], summarized_count: int) -> bool:
    """
    Tự động nhận diện khi nào cần nén.
    Điều kiện: số tin nhắn CHƯA nén (= len(history) - BUFFER_SIZE) >= COMPRESSION_THRESHOLD
    """
    unsummarized = len(history) - BUFFER_SIZE
    return unsummarized >= COMPRESSION_THRESHOLD


def run_compression_async(
    session_id: str,
    class_id: str,
    user_id: str,
    history: list[dict],
    current_summary: str,
    summarized_count: int,
):
    """
    Chạy nén hội thoại nền (background thread):
      1. Tóm tắt các tin nhắn cũ (ngoài BUFFER_SIZE cuối)
      2. Cập nhật MongoDB
    """
    import threading

    def _task():
        # Chỉ nén các tin nhắn nằm ngoài buffer
        to_summarize = (
            history[:-BUFFER_SIZE] if len(history) > BUFFER_SIZE else history
        )
        new_summary = summarize_history(to_summarize, current_summary)
        new_count = summarized_count + len(to_summarize)
        update_session_summary_callback(session_id, new_summary, new_count)
        print(
            f"[MemoryHelper] Nén xong: {len(to_summarize)} tin nhắn vào summary ({session_id[:8]}...)"
        )

    threading.Thread(target=_task, daemon=True).start()


def build_memory_context(query: str, class_id: str, summary: str, history: list[dict]) -> dict:
    """
    Tổng hợp tất cả các thành phần bộ nhớ để ghép vào Prompt:

    Returns:
      {
        "summary": str,                  # Bản tóm tắt cũ
        "semantic_snippets": [str, ...], # Các đoạn chat liên quan từ Vector DB
        "buffer": [dict, ...],           # 3-4 tin nhắn gần nhất
      }
    """
    # Buffer: chỉ giữ BUFFER_SIZE tin gần nhất
    buffer = history[-BUFFER_SIZE:] if len(history) > BUFFER_SIZE else history

    # Semantic Search: tìm các đoạn hội thoại liên quan trong cùng lớp
    semantic_snippets = search_chat_memory(query, class_id)

    return {
        "summary": summary,
        "semantic_snippets": semantic_snippets,
        "buffer": buffer,
    }
