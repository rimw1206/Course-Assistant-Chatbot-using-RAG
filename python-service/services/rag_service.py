"""RAG Service - Document retrieval, context building, and prompt generation."""

import os
import re
import time
from typing import Any, Dict, List, Optional
from langchain_community.vectorstores.chroma import Chroma
from core.config import MMR_LAMBDA


def format_sources(docs):
    """Format retrieved documents into source list with file and page info."""
    source_map = {}
    formatted_sources = []

    for doc in docs:
        source = doc.metadata.get("source", "Unknown")
        file_name = os.path.basename(source)
        page = doc.metadata.get("page", "N/A")
        page_num = int(page) + 1 if str(page).isdigit() else page

        key = f"{file_name}-{page_num}"

        if key not in source_map:
            source_id = len(source_map) + 1
            source_map[key] = source_id

            formatted_sources.append(
                {"id": source_id, "file": file_name, "page": page_num}
            )

    return source_map, formatted_sources


def build_context(docs):
    """Build context string from retrieved documents with source citations."""
    source_map, formatted_sources = format_sources(docs)
    context_parts = []

    for doc in docs:
        source = doc.metadata.get("source", "Unknown")
        file_name = os.path.basename(source)
        page = doc.metadata.get("page", "N/A")
        page_num = int(page) + 1 if str(page).isdigit() else page

        key = f"{file_name}-{page_num}"
        source_id = source_map.get(key, "?")

        context_parts.append(
            f"[{source_id}] ({file_name} - trang {page_num})\n{doc.page_content}"
        )

    context = "\n\n".join(context_parts)
    return context, formatted_sources


def build_prompt(
    context: str,
    question: str,
    history: list = [],
    memory_ctx: dict = None,
):
    """
    Build prompt from context, question, and optional memory context.

    Args:
        context: Retrieved documents context
        question: User question
        history: Conversation history
        memory_ctx: Optional memory context with summary, semantic snippets, buffer

    Returns:
        Formatted prompt string
    """
    # Component 1: Previous summary
    summary_section = ""
    if memory_ctx and memory_ctx.get("summary"):
        summary_section = f"""TÓM TẮT CÁC CUỘC HỘI THOẠI TRƯỚC (ngữ cảnh đã nén):
{memory_ctx['summary']}

"""

    # Component 2: Semantic Memory (related snippets)
    semantic_section = ""
    snippets = memory_ctx.get("semantic_snippets", []) if memory_ctx else []
    if snippets:
        snippet_text = "\n---\n".join(snippets)
        semantic_section = f"""CÁC ĐOẠN HỘI THOẠI LIÊN QUAN (tìm bằng Semantic Search, cùng lớp học):
{snippet_text}

"""

    # Component 3: Buffer (recent messages)
    from core.config import BUFFER_SIZE

    buffer_msgs = (memory_ctx.get("buffer") or []) if memory_ctx else []
    if not buffer_msgs and history:
        buffer_msgs = history[-BUFFER_SIZE:]

    history_text = ""
    if buffer_msgs:
        lines = []
        for msg in buffer_msgs:
            role = msg.role if hasattr(msg, "role") else msg.get("role", "")
            content = msg.content if hasattr(msg, "content") else msg.get("content", "")
            label = "Người dùng" if role == "user" else "Trợ lý"
            lines.append(f"{label}: {content}")
        history_text = "\n".join(lines)

    history_section = (
        f"""HỘI THOẠI GẦN NHẤT (để hiểu ngữ cảnh trực tiếp):
{history_text}

"""
        if history_text
        else ""
    )

    return f"""
Bạn là trợ giảng AI hỗ trợ sinh viên học tập.

{summary_section}{semantic_section}{history_section}===============================
HÃY SUY NGHĨ TỪNG BƯỚC (Zero-shot Chain of Thought):
1. Đọc kỹ CÂU HỎI HIỆN TẠI.
2. Phân tích ngữ cảnh từ TÀI LIỆU và HỘI THOẠI.
3. Trích xuất CHÍNH XÁC thông tin có liên quan từ TÀI LIỆU.
4. Tổng hợp thông tin thành câu trả lời.
===============================

QUY TẮC NỘI DUNG:
- Chỉ dùng thông tin từ tài liệu được cung cấp
- Không được bịa hoặc suy diễn ngoài tài liệu
- Nếu không có thông tin → nói "Không có trong tài liệu"
- Mỗi khi dùng thông tin từ đoạn nào, hãy ghi số nguồn [N] ngay sau câu đó (ví dụ: "...như vậy [1].")
- Chỉ trích dẫn đúng những nguồn bạn thực sự sử dụng
- Diễn giải thông tin bằng lời của bạn, không copy nguyên văn từ tài liệu
- Nếu câu hỏi liên quan đến hội thoại trước (ví dụ: "nó", "cái đó", "lợi ích gì"...), hãy dùng ngữ cảnh bộ nhớ để hiểu
- Khi nhiều tài liệu cùng chứa thông tin, ưu tiên trích dẫn tài liệu có NHIỀU đoạn liên quan nhất
- KHÔNG trộn lẫn nguồn từ nhiều file khác nhau nếu câu hỏi chỉ cần trả lời từ 1 file
- Nếu context chứa thông tin mâu thuẫn giữa các file, hãy nêu rõ sự khác biệt thay vì trộn lẫn

QUY TẮC TRÌNH BÀY:
- Trả lời đầy đủ, rõ ràng — không được cắt ngắn hay bỏ sót ý quan trọng
- Dùng cấu trúc có đề mục, gạch đầu dòng hoặc đánh số nếu câu hỏi có nhiều phần
- Giải thích thuật ngữ hoặc khái niệm khó bằng ngôn ngữ dễ hiểu
- Độ dài câu trả lời phải tương xứng với độ phức tạp của câu hỏi

TÀI LIỆU:
{context}

CÂU HỎI HIỆN TẠI:
{question}

TRẢ LỜI (đầy đủ, có trích dẫn [N]):
⚠️ Bắt buộc: Mỗi câu lấy thông tin từ tài liệu PHẢI có [N] ở cuối câu đó.
"""


def extract_cited_sources(response_text: str, all_sources: list) -> list:
    """Extract only sources that are cited with [N] in the response."""
    cited_ids = {int(m) for m in re.findall(r"\[(\d+)\]", response_text)}
    return [s for s in all_sources if s["id"] in cited_ids]


def chroma_metadata_filter(class_id: Optional[str]):
    """Create metadata filter dict for Chroma queries."""
    if not class_id or not str(class_id).strip():
        return None
    return {"class_id": str(class_id).strip()}


def retrieve_documents(
    vector_db: Chroma, query: str, k: int, class_id: Optional[str]
) -> List[Any]:
    """
    Retrieve documents using MMR search.

    If class_id is provided, first tries filtered search; if empty, falls back to
    broad search and filters client-side.
    """
    cid = str(class_id).strip() if class_id else ""

    def safe_search(q: str, n: int, flt: Optional[dict]) -> List[Any]:
        try:
            return vector_db.max_marginal_relevance_search(
                q, k=n, fetch_k=20, lambda_mult=MMR_LAMBDA, filter=flt
            )
        except Exception as e:
            print(f"[retrieve_documents] mmr_search k={n} filter={flt} error: {e}")
            return []

    if not cid:
        return safe_search(query, k, None)

    filt = chroma_metadata_filter(class_id)
    docs = safe_search(query, k, filt)
    if docs:
        return docs

    # Fallback: broad search + client-side filter
    broad_k = min(max(k * 5, 15), 50)
    broad = safe_search(query, broad_k, None)
    filtered = [
        d
        for d in broad
        if not d.metadata.get("class_id") or str(d.metadata.get("class_id")) == cid
    ]
    return filtered[:k]


def extract_text(content) -> str:
    """Extract text from various content formats (str, list, dict)."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict):
                parts.append(item.get("text", ""))
        return "".join(parts)
    return str(content) if content else ""


def log_stage_timing(stage: str, start_ts: float, request_id: str = ""):
    """Log timing for a processing stage."""
    elapsed_ms = int((time.perf_counter() - start_ts) * 1000)
    prefix = f"[Timing]{'[' + request_id + ']' if request_id else ''}"
    print(f"{prefix} {stage}: {elapsed_ms}ms")


def log_prompt_metrics(
    request_id: str,
    *,
    context: str = "",
    prompt: str = "",
    history: Optional[list] = None,
    docs: Optional[list] = None,
    memory_ctx: Optional[dict] = None,
):
    """Log metrics about the prompt and context."""
    history_len = len(history or [])
    doc_count = len(docs or [])
    snippet_count = len((memory_ctx or {}).get("semantic_snippets", []) or [])
    buffer_count = len((memory_ctx or {}).get("buffer", []) or [])
    print(
        f"[Metrics][{request_id}] context_chars={len(context)} prompt_chars={len(prompt)} "
        f"history_msgs={history_len} docs={doc_count} semantic_snippets={snippet_count} buffer_msgs={buffer_count}"
    )
