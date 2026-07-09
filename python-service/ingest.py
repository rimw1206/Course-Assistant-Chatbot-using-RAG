"""Document Ingestion Pipeline - Loading and processing documents into ChromaDB."""

import os
import re
import time
from datetime import datetime
from langchain_community.document_loaders import (
    PyPDFLoader,
    Docx2txtLoader,
    UnstructuredPowerPointLoader,
    TextLoader,
)
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores.chroma import Chroma

# Use core infrastructure
from core.config import (
    CHUNK_SIZE,
    CHUNK_OVERLAP,
    UPLOAD_DIR,
    EMBED_BATCH_SIZE,
)
from core.embeddings import get_doc_embeddings
from core.database import get_chroma_client

# Sử dụng chung bộ embeddings chuyên dụng cho Document
embeddings = get_doc_embeddings()
embeddings_query = (
    embeddings  # (để tương thích nếu có module khác mượn biến này)
)
print(f"[ingest] Bộ Embedding Document API đã được hook thành công (Singleton).")

chroma_client = get_chroma_client()


def _log_ingest_timing(stage: str, start_ts: float, trace_id: str = ""):
    elapsed_ms = int((time.perf_counter() - start_ts) * 1000)
    prefix = f"[IngestTiming]{'[' + trace_id + ']' if trace_id else ''}"
    print(f"{prefix} {stage}: {elapsed_ms}ms")


def _prepare_document_texts(
    file_path: str,
    original_name: str = "",
    doc_id: str = "",
    class_id: str = "",
) -> list:
    """Local-only stage: load, preprocess, split và gắn metadata cơ bản."""
    trace_id = doc_id or os.path.basename(file_path)
    total_start = time.perf_counter()

    full_path = file_path if os.path.isabs(file_path) else os.path.join(UPLOAD_DIR, file_path)
    if not os.path.exists(full_path):
        print(f"Loi: Khong tim thay file {full_path}!")
        raise FileNotFoundError(f"File not found at {full_path}")

    display_name = original_name.strip() if original_name and original_name.strip() else os.path.basename(full_path)
    print(f"--- Bat dau nap tai lieu: {display_name} ---")

    ext = os.path.splitext(full_path)[1].lower()

    if ext == ".pdf":
        loader = PyPDFLoader(full_path, extract_images=False)
    elif ext in [".docx", ".doc"]:
        loader = Docx2txtLoader(full_path)
    elif ext in [".pptx", ".ppt"]:
        loader = UnstructuredPowerPointLoader(full_path)
    elif ext == ".txt":
        loader = TextLoader(full_path, encoding="utf-8")
    else:
        raise ValueError(f"Dinh dang file khong ho tro: {ext}")

    load_start = time.perf_counter()
    documents = loader.load()
    _log_ingest_timing("load_documents", load_start, trace_id)

    def preprocess_pages(pages):
        if not pages:
            return pages

        total_pages = len(pages)
        if total_pages >= 3:
            counts = {}
            for p in pages:
                lines = [l.strip() for l in p.page_content.splitlines() if l.strip()]
                candidates = (lines[:2] + lines[-2:]) if lines else []
                for line in candidates:
                    if 3 <= len(line) <= 120:
                        counts[line] = counts.get(line, 0) + 1

            threshold = max(3, int(total_pages * 0.3))
            repeated = {line for line, c in counts.items() if c >= threshold}
        else:
            repeated = set()

        cleaned = []
        for p in pages:
            lines = [l.strip() for l in p.page_content.splitlines() if l.strip()]
            filtered = []
            for line in lines:
                if line in repeated:
                    continue
                if re.fullmatch(r"\d+", line):
                    continue
                filtered.append(line)

            text = "\n".join(filtered)
            text = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", text)
            text = re.sub(r"\s*\n\s*", " ", text)
            text = re.sub(r"\s{2,}", " ", text).strip()
            p.page_content = text
            cleaned.append(p)

        return cleaned

    def is_quality_chunk(text: str, min_chars: int = 80, min_alpha_ratio: float = 0.4) -> bool:
        stripped = text.strip()
        if len(stripped) < min_chars:
            return False
        alpha = sum(1 for ch in stripped if ch.isalnum())
        ratio = alpha / max(len(stripped), 1)
        return ratio >= min_alpha_ratio

    preprocess_start = time.perf_counter()
    documents = preprocess_pages(documents)
    _log_ingest_timing("preprocess_pages", preprocess_start, trace_id)

    metadata_attach_start = time.perf_counter()
    for doc in documents:
        doc.metadata["source"] = display_name
        if doc_id:
            doc.metadata["doc_id"] = doc_id
        if class_id:
            doc.metadata["class_id"] = class_id
    _log_ingest_timing("attach_base_metadata", metadata_attach_start, trace_id)

    split_start = time.perf_counter()
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)
    all_texts = text_splitter.split_documents(documents)
    _log_ingest_timing("split_documents", split_start, trace_id)

    filter_start = time.perf_counter()
    texts = [
        t for t in all_texts
        if t.page_content and t.page_content.strip() and is_quality_chunk(t.page_content)
    ]
    _log_ingest_timing("filter_quality_chunks", filter_start, trace_id)

    skipped = len(all_texts) - len(texts)
    if skipped:
        print(f"[ingest] Bỏ qua {skipped} chunk kém chất lượng.")

    if not texts:
        raise ValueError("Tài liệu không có nội dung text nào có thể trích xuất.")

    print(f"[ingest] Tổng số chunk hợp lệ: {len(texts)}")

    file_size = os.path.getsize(full_path)
    processed_at = datetime.utcnow().isoformat() + "Z"
    total_chunks = len(texts)
    enrich_meta_start = time.perf_counter()
    for idx, doc in enumerate(texts, start=1):
        doc.metadata["file_name"] = display_name
        doc.metadata["file_ext"] = ext
        doc.metadata["file_size"] = file_size
        doc.metadata["processed_at"] = processed_at
        doc.metadata["ingest_version"] = "v3"
        doc.metadata["ingest_chunk_size"] = CHUNK_SIZE
        doc.metadata["ingest_chunk_overlap"] = CHUNK_OVERLAP
        doc.metadata["chunk_index"] = idx
        doc.metadata["chunk_total"] = total_chunks
    _log_ingest_timing("enrich_chunk_metadata", enrich_meta_start, trace_id)
    _log_ingest_timing("prepare_documents_total", total_start, trace_id)
    return texts


def store_chunks_in_vector_db(texts: list, collection_name: str, doc_id: str = "", class_id: str = "") -> int:
    trace_id = doc_id or collection_name
    if not texts:
        raise ValueError("Không có chunk hợp lệ để lưu vào Vector DB.")

    print(f"[ingest] Đưa {len(texts)} chunk vào Vector DB '{collection_name}'...")

    BATCH_SIZE = int(os.getenv("EMBED_BATCH_SIZE", str(EMBED_BATCH_SIZE)))
    total_batches = (len(texts) + BATCH_SIZE - 1) // BATCH_SIZE

    embed_total_start = time.perf_counter()
    for i in range(0, len(texts), BATCH_SIZE):
        batch_start = time.perf_counter()
        batch = texts[i : i + BATCH_SIZE]
        batch_num = i // BATCH_SIZE + 1
        print(f"[ingest] Nhúng lô {batch_num}/{total_batches} ({len(batch)} chunks)...")
        Chroma.from_documents(
            client=chroma_client,
            documents=batch,
            embedding=embeddings,
            collection_name=collection_name,
        )
        _log_ingest_timing(f"embed_batch_{batch_num}/{total_batches}", batch_start, trace_id)
    _log_ingest_timing("embed_all_batches", embed_total_start, trace_id)
    return len(texts)


def ingest_document(file_path: str, collection_name: str, original_name: str = "", doc_id: str = "", class_id: str = ""):
    """Backward-compatible wrapper: load/split local rồi embed/store."""
    texts = _prepare_document_texts(file_path, original_name, doc_id, class_id)
    stored = store_chunks_in_vector_db(texts, collection_name, doc_id=doc_id, class_id=class_id)
    print(f"--- THANH CONG: Da nap {stored} doan du lieu vao '{collection_name}'! ---")
    return stored


if __name__ == "__main__":
    TEST_FILE = "data.pdf"
    if not os.path.exists(TEST_FILE):
        print(f"Loi: Vui long dat file ten '{TEST_FILE}' vao thu muc nay.")
    else:
        try:
            UPLOAD_DIR = "."
            TEST_COLLECTION = os.getenv("CHROMA_COLLECTION", "course_materials")
            ingest_document(file_path=TEST_FILE, collection_name=TEST_COLLECTION, original_name=TEST_FILE)
        except Exception as e:
            print(f"Loi: {e}")