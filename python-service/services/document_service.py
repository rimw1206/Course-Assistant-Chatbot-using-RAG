"""Document Service - Background document processing and status management."""

import time
import requests
from models.schemas import IngestRequest
from core.config import BACKEND_INTERNAL_URL, INTERNAL_API_SECRET
from ingest import _prepare_document_texts, store_chunks_in_vector_db
from hybrid_retriever import (
    invalidate_bm25_cache,
    rebuild_bm25_index_for_class_async,
)
from core.database import get_chroma_client


def update_status(doc_id: str, status: str, error_msg: str = "", meta: dict = None):
    """
    Callback to update document processing status in backend MongoDB.

    Args:
        doc_id: Document ID
        status: Status (processing, ready, error)
        error_msg: Error message if applicable
        meta: Additional metadata
    """
    try:
        url = f"{BACKEND_INTERNAL_URL}/api/admin/internal/documents/{doc_id}/status"
        headers = {
            "x-internal-secret": INTERNAL_API_SECRET,
            "Content-Type": "application/json",
        }
        data = {"status": status, "errorMsg": error_msg}
        if meta:
            data["meta"] = meta
        res = requests.put(url, headers=headers, json=data)
        print(
            f"[Callback] Report NodeJS {doc_id} -> {status}: HTTP {res.status_code} - {res.text}"
        )
    except Exception as e:
        print(f"[Callback Error] Connection error to NodeJS: {e}")


def process_document_background(req: IngestRequest):
    """
    Background task for document processing pipeline.

    Steps:
    1. Load and preprocess document
    2. Split into chunks
    3. Embed and store in ChromaDB
    4. Update status to "ready"
    5. Rebuild BM25 index asynchronously

    Args:
        req: IngestRequest with docId, classId, filePath, fileName
    """
    print(f"\n--- START PROCESSING: {req.fileName} ---")
    try:
        trace_id = req.docId or req.fileName
        start_ts = time.perf_counter()

        # Step 1: Update status to processing
        status_start = time.perf_counter()
        update_status(req.docId, "processing")
        elapsed_ms = int((time.perf_counter() - status_start) * 1000)
        print(f"[Timing] ingest_status_processing: {elapsed_ms}ms")

        # Step 2: Load and split document
        load_split_start = time.perf_counter()
        texts = _prepare_document_texts(
            req.filePath,
            original_name=req.fileName,
            doc_id=req.docId,
            class_id=req.classId,
        )
        elapsed_ms = int((time.perf_counter() - load_split_start) * 1000)
        print(f"[Timing] ingest_load_split_local: {elapsed_ms}ms")

        # Step 3: Embed and store chunks
        embed_store_start = time.perf_counter()
        chunk_count = store_chunks_in_vector_db(
            texts, "course_materials", doc_id=req.docId, class_id=req.classId
        )
        elapsed_ms = int((time.perf_counter() - embed_store_start) * 1000)
        print(f"[Timing] ingest_embed_store_gpu: {elapsed_ms}ms")

        # Step 4: Invalidate BM25 cache
        invalidate_start = time.perf_counter()
        invalidate_bm25_cache(
            req.classId, collection_name="course_materials", delete_persisted=False
        )
        elapsed_ms = int((time.perf_counter() - invalidate_start) * 1000)
        print(f"[Timing] bm25_invalidate_ram: {elapsed_ms}ms")

        # Step 5: Update status to ready
        elapsed_ms = int((time.perf_counter() - start_ts) * 1000)
        status_ready_start = time.perf_counter()
        update_status(
            req.docId,
            "ready",
            meta={
                "chunkCount": chunk_count,
                "processMs": elapsed_ms,
                "bm25Rebuilt": False,
                "bm25RebuildScheduled": True,
            },
        )
        elapsed_ms = int((time.perf_counter() - status_ready_start) * 1000)
        print(f"[Timing] ingest_status_ready: {elapsed_ms}ms")

        # Step 6: Schedule BM25 rebuild asynchronously
        bm25_rebuild_start = time.perf_counter()
        rebuild_thread = rebuild_bm25_index_for_class_async(
            chroma_client=get_chroma_client(),
            collection_name="course_materials",
            class_id=req.classId,
            k=4,
        )
        elapsed_ms = int((time.perf_counter() - bm25_rebuild_start) * 1000)
        print(f"[Timing] bm25_rebuild_scheduled: {elapsed_ms}ms")

        if rebuild_thread is not None:
            try:
                update_status(
                    req.docId,
                    "ready",
                    meta={
                        "chunkCount": chunk_count,
                        "processMs": elapsed_ms,
                        "bm25Rebuilt": False,
                        "bm25RebuildScheduled": True,
                    },
                )
            except Exception:
                pass

        elapsed_ms = int((time.perf_counter() - start_ts) * 1000)
        print(f"[Timing] ingest_pipeline_total: {elapsed_ms}ms")
        print(f"--- DONE PROCESSING: {req.fileName} ---")

    except Exception as e:
        print(f"--- ERROR PROCESSING {req.fileName}: {e} ---")
        update_status(req.docId, "error", str(e))
