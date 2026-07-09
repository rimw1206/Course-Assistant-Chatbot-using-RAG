"""Hybrid Retriever with persistent BM25 index and parallel Dense/BM25 search."""
import asyncio
import hashlib
import os
import pickle
import time
import threading
from pathlib import Path
from typing import Dict, List, Optional
from collections import Counter

from langchain_community.retrievers import BM25Retriever
from langchain_community.vectorstores.chroma import Chroma
from langchain_core.documents import Document

# Trọng số mặc định: 40% keyword, 60% semantic
BM25_WEIGHT = float(os.getenv("BM25_WEIGHT", "0.4"))
DENSE_WEIGHT = float(os.getenv("DENSE_WEIGHT", "0.6"))
# Điểm thưởng cohesion cho chunks cùng file với dominant source
SOURCE_COHESION_BOOST = float(os.getenv("SOURCE_COHESION_BOOST", "0.015"))

# Cache BM25 retriever theo class_id trong RAM
_bm25_cache: dict = {}
BM25_INDEX_DIR = Path(os.getenv("BM25_INDEX_DIR", "./bm25_indexes"))
BM25_INDEX_DIR.mkdir(parents=True, exist_ok=True)


def _log_timing(stage: str, start_ts: float, trace_id: str = ""):
    elapsed_ms = int((time.perf_counter() - start_ts) * 1000)
    prefix = f"[RetrievalTiming]{'[' + trace_id + ']' if trace_id else ''}"
    print(f"{prefix} {stage}: {elapsed_ms}ms")


def _safe_id(value: str) -> str:
    return "".join(ch if ch.isalnum() or ch in {"-", "_"} else "_" for ch in str(value))


def _bm25_index_path(collection_name: str, class_id: str) -> Path:
    return BM25_INDEX_DIR / f"bm25_{_safe_id(collection_name)}_{_safe_id(class_id)}.pkl"


def _doc_key(doc: Document) -> str:
    payload = f"{doc.page_content}||{doc.metadata.get('source','')}||{doc.metadata.get('page','')}||{doc.metadata.get('chunk_index','')}"
    return hashlib.sha1(payload.encode("utf-8", errors="ignore")).hexdigest()


def _rrf_fuse(dense_docs: List[Document], bm25_docs: List[Document], k: int, skip_cohesion: bool = False) -> List[Document]:
    """Reciprocal Rank Fusion. skip_cohesion=True khi đã filter theo doc_id cụ thể."""
    scores: Dict[str, float] = {}
    doc_map: Dict[str, Document] = {}

    for rank, doc in enumerate(dense_docs, start=1):
        key = _doc_key(doc)
        doc_map[key] = doc
        scores[key] = scores.get(key, 0.0) + (DENSE_WEIGHT / (60 + rank))

    for rank, doc in enumerate(bm25_docs, start=1):
        key = _doc_key(doc)
        doc_map.setdefault(key, doc)
        scores[key] = scores.get(key, 0.0) + (BM25_WEIGHT / (60 + rank))

    # --- Source Cohesion Boost (bỏ qua khi đã filter theo doc_id) ---
    if not skip_cohesion:
        source_counts = Counter(doc.metadata.get("source") for doc in dense_docs[:5] if doc.metadata.get("source"))
        if source_counts:
            dominant_source = source_counts.most_common(1)[0][0]
            for key, doc in doc_map.items():
                if doc.metadata.get("source") == dominant_source:
                    scores[key] += SOURCE_COHESION_BOOST

    ranked_keys = sorted(scores.keys(), key=lambda x: scores[x], reverse=True)
    return [doc_map[key] for key in ranked_keys[:k]]


def _load_class_documents(chroma_client, collection_name: str, class_id: str) -> List[Document]:
    """Lấy tất cả chunks của một class_id từ ChromaDB."""
    try:
        load_start = time.perf_counter()
        collection = chroma_client.get_collection(name=collection_name)
        results = collection.get(
            where={"class_id": class_id},
            include=["documents", "metadatas"]
        )
        docs = []
        for text, meta in zip(results["documents"], results["metadatas"]):
            if text and text.strip():
                docs.append(Document(page_content=text, metadata=meta or {}))
        _log_timing(f"load_class_documents[{class_id}]", load_start)
        return docs
    except Exception as e:
        print(f"[HybridRetriever] Lỗi load docs cho class {class_id}: {e}")
        return []


def _load_bm25_retriever_from_disk(collection_name: str, class_id: str, k: int) -> Optional[BM25Retriever]:
    path = _bm25_index_path(collection_name, class_id)
    if not path.exists():
        return None
    try:
        read_start = time.perf_counter()
        with path.open("rb") as f:
            payload = pickle.load(f)
        retriever = payload.get("retriever")
        if retriever is None:
            return None
        retriever.k = k
        _log_timing(f"bm25_disk_load[{class_id}]", read_start)
        return retriever
    except Exception as e:
        print(f"[HybridRetriever] Lỗi load BM25 index file {path}: {e}")
        return None


def _save_bm25_retriever_to_disk(collection_name: str, class_id: str, retriever: BM25Retriever, doc_count: int):
    path = _bm25_index_path(collection_name, class_id)
    try:
        write_start = time.perf_counter()
        with path.open("wb") as f:
            pickle.dump(
                {
                    "retriever": retriever,
                    "doc_count": doc_count,
                    "saved_at": time.time(),
                },
                f,
            )
        _log_timing(f"bm25_disk_save[{class_id}]", write_start)
    except Exception as e:
        print(f"[HybridRetriever] Lỗi save BM25 index file {path}: {e}")


def _get_bm25_retriever(collection_name: str, class_id: str, k: int) -> Optional[BM25Retriever]:
    """Lấy BM25 retriever từ RAM hoặc disk (không rebuild trong luồng chat)."""
    cache_start = time.perf_counter()
    cached = _bm25_cache.get(class_id)
    if cached:
        cached["retriever"].k = k
        _log_timing(f"bm25_cache_hit[{class_id}]", cache_start)
        return cached["retriever"]

    disk_start = time.perf_counter()
    retriever = _load_bm25_retriever_from_disk(collection_name, class_id, k)
    if retriever:
        _bm25_cache[class_id] = {
            "retriever": retriever,
            "timestamp": time.time(),
        }
        _log_timing(f"bm25_cache_fill_from_disk[{class_id}]", disk_start)
        return retriever

    _log_timing(f"bm25_miss[{class_id}]", disk_start)
    return None


def rebuild_bm25_index_for_class(chroma_client, collection_name: str, class_id: str, k: int = 4) -> bool:
    """Event-driven rebuild: gọi sau khi ingest thành công."""
    cid = str(class_id).strip() if class_id else ""
    if not cid:
        return False

    rebuild_start = time.perf_counter()
    docs = _load_class_documents(chroma_client, collection_name, cid)
    if not docs:
        print(f"[HybridRetriever] Không có docs để build BM25 index cho class {cid}")
        return False

    bm25_build_start = time.perf_counter()
    retriever = BM25Retriever.from_documents(docs, k=k)
    _log_timing(f"bm25_build[{cid}]", bm25_build_start)

    _save_bm25_retriever_to_disk(collection_name, cid, retriever, len(docs))
    _bm25_cache[cid] = {
        "retriever": retriever,
        "timestamp": time.time(),
    }
    _log_timing(f"bm25_rebuild_total[{cid}]", rebuild_start)
    print(f"[HybridRetriever] BM25 index rebuilt cho class {cid}: {len(docs)} chunks")
    return True


def rebuild_bm25_index_for_class_async(chroma_client, collection_name: str, class_id: str, k: int = 4):
    """Chạy rebuild BM25 ở background thread và trả về thread handle."""
    cid = str(class_id).strip() if class_id else ""
    if not cid:
        return None

    def _task():
        try:
            rebuild_bm25_index_for_class(chroma_client, collection_name, cid, k=k)
        except Exception as e:
            print(f"[HybridRetriever] Async BM25 rebuild failed for class {cid}: {e}")

    thread = threading.Thread(target=_task, daemon=True)
    thread.start()
    print(f"[HybridRetriever] Scheduled async BM25 rebuild for class {cid}")
    return thread


def invalidate_bm25_cache(class_id: str, collection_name: str = "course_materials", delete_persisted: bool = False):
    """Xóa cache BM25 RAM; có thể xóa luôn file persisted index khi cần."""
    cid = str(class_id).strip() if class_id else ""
    if not cid:
        return

    if cid in _bm25_cache:
        del _bm25_cache[cid]
        print(f"[HybridRetriever] Cache BM25 RAM invalidated cho class {cid}")

    if delete_persisted:
        path = _bm25_index_path(collection_name, cid)
        if path.exists():
            try:
                path.unlink()
                print(f"[HybridRetriever] Cache BM25 file invalidated: {path}")
            except Exception as e:
                print(f"[HybridRetriever] Không thể xoá BM25 index file {path}: {e}")


def hybrid_retrieve(
    vector_db: Chroma,
    chroma_client,
    collection_name: str,
    query: str,
    k: int,
    class_id: Optional[str],
    mmr_lambda: float = 0.5,
    doc_id: Optional[str] = None,
) -> List[Document]:
    """
    Hybrid Search: BM25 (Sparse) + ChromaDB (Dense), gộp bằng RRF.
    - doc_id: nếu có, thêm filter metadata theo tài liệu cụ thể.
    - Fallback: nếu filter doc_id trả 0 kết quả → retry chỉ với class_id.
    """
    cid = str(class_id).strip() if class_id else ""
    did = str(doc_id).strip() if doc_id else ""

    if not cid:
        try:
            dense_only_start = time.perf_counter()
            results = vector_db.max_marginal_relevance_search(
                query, k=k, fetch_k=60, lambda_mult=mmr_lambda
            )
            _log_timing("dense_only_search[global]", dense_only_start)
            return results
        except Exception as e:
            print(f"[HybridRetriever] Dense search error (no class_id): {e}")
            return []

    # Xây dựng metadata filter
    meta_filter = {"class_id": cid}
    if did:
        meta_filter["doc_id"] = did

    dense_setup_start = time.perf_counter()
    dense_retriever = vector_db.as_retriever(
        search_type="mmr",
        search_kwargs={"k": k, "fetch_k": 60, "lambda_mult": mmr_lambda, "filter": meta_filter},
    )
    _log_timing(f"dense_retriever_setup[{cid}]", dense_setup_start)

    bm25_start = time.perf_counter()
    bm25 = _get_bm25_retriever(collection_name, cid, k=k)
    _log_timing(f"bm25_get[{cid}]", bm25_start)

    if not bm25:
        print(f"[HybridRetriever] BM25 index chưa sẵn sàng cho class {cid}, fallback Dense-only")
        try:
            results = dense_retriever.invoke(query)
            # Fallback nếu filter doc_id quá chặt
            if not results and did:
                print(f"[HybridRetriever] doc_id filter trả rỗng, fallback class-only")
                fallback_retriever = vector_db.as_retriever(
                    search_type="mmr",
                    search_kwargs={"k": k, "fetch_k": 60, "lambda_mult": mmr_lambda, "filter": {"class_id": cid}},
                )
                results = fallback_retriever.invoke(query)
            return results
        except Exception as e:
            print(f"[HybridRetriever] Dense retriever error: {e}")
            return []

    try:
        dense_docs = dense_retriever.invoke(query)
        bm25_docs = bm25.invoke(query)

        # BM25 post-filter theo doc_id
        if did and bm25_docs:
            bm25_docs = [d for d in bm25_docs if str(d.metadata.get("doc_id", "")).strip() == did]

        # Fallback nếu filter doc_id quá chặt
        if not dense_docs and did:
            print(f"[HybridRetriever] doc_id filter rỗng, fallback class-only (sync)")
            fallback_retriever = vector_db.as_retriever(
                search_type="mmr",
                search_kwargs={"k": k, "fetch_k": 60, "lambda_mult": mmr_lambda, "filter": {"class_id": cid}},
            )
            dense_docs = fallback_retriever.invoke(query)
            bm25_docs_all = bm25.invoke(query)
            results = _rrf_fuse(dense_docs, bm25_docs_all, k=k, skip_cohesion=False)
            return results

        results = _rrf_fuse(dense_docs, bm25_docs, k=k, skip_cohesion=bool(did))
        print(f"[HybridRetriever] Hybrid search: {len(results)} chunks (doc_id={did or 'all'})")
        return results
    except Exception as e:
        print(f"[HybridRetriever] Hybrid error: {e}, fallback Dense-only")
        try:
            return dense_retriever.invoke(query)
        except Exception as fallback_err:
            print(f"[HybridRetriever] Dense fallback error: {fallback_err}")
            return []


async def hybrid_retrieve_parallel(
    vector_db: Chroma,
    chroma_client,
    collection_name: str,
    query: str,
    k: int,
    class_id: Optional[str],
    mmr_lambda: float = 0.5,
    doc_id: Optional[str] = None,
) -> List[Document]:
    """Hybrid retrieval song song Dense + BM25 bằng asyncio.gather.
    - doc_id: nếu có, filter theo tài liệu cụ thể. Fallback về class-only nếu rỗng.
    """
    cid = str(class_id).strip() if class_id else ""
    did = str(doc_id).strip() if doc_id else ""

    if not cid:
        dense_only_start = time.perf_counter()
        results = await asyncio.to_thread(
            vector_db.max_marginal_relevance_search, query, k, 20, mmr_lambda,
        )
        _log_timing("dense_only_search[global]", dense_only_start)
        return results

    if did:
        meta_filter = {"$and": [{"class_id": cid}, {"doc_id": did}]}
    else:
        meta_filter = {"class_id": cid}

    dense_setup_start = time.perf_counter()
    dense_retriever = vector_db.as_retriever(
        search_type="mmr",
        search_kwargs={"k": k, "fetch_k": 60, "lambda_mult": mmr_lambda, "filter": meta_filter},
    )
    _log_timing(f"dense_retriever_setup[{cid}]", dense_setup_start)

    bm25_start = time.perf_counter()
    bm25 = _get_bm25_retriever(collection_name, cid, k=k)
    _log_timing(f"bm25_get[{cid}]", bm25_start)

    if not bm25:
        print(f"[HybridRetriever] BM25 index chưa sẵn sàng cho class {cid}, fallback Dense-only")
        results = await asyncio.to_thread(dense_retriever.invoke, query)
        if not results and did:
            print(f"[HybridRetriever] doc_id filter rỗng, fallback class-only")
            fallback = vector_db.as_retriever(
                search_type="mmr",
                search_kwargs={"k": k, "fetch_k": 60, "lambda_mult": mmr_lambda, "filter": {"class_id": cid}},
            )
            results = await asyncio.to_thread(fallback.invoke, query)
        return results

    dense_invoke_start = time.perf_counter()
    bm25_invoke_start = time.perf_counter()
    dense_task = asyncio.to_thread(dense_retriever.invoke, query)
    bm25_task = asyncio.to_thread(bm25.invoke, query)
    dense_docs, bm25_docs = await asyncio.gather(dense_task, bm25_task)
    _log_timing(f"dense_invoke[{cid}]", dense_invoke_start)
    _log_timing(f"bm25_invoke[{cid}]", bm25_invoke_start)

    # BM25 post-filter theo doc_id
    if did and bm25_docs:
        bm25_docs = [d for d in bm25_docs if str(d.metadata.get("doc_id", "")).strip() == did]

    # Fallback nếu dense filter doc_id trả về rỗng
    if not dense_docs and did:
        print(f"[HybridRetriever] doc_id={did} filter rỗng, fallback class-only")
        fallback = vector_db.as_retriever(
            search_type="mmr",
            search_kwargs={"k": k, "fetch_k": 60, "lambda_mult": mmr_lambda, "filter": {"class_id": cid}},
        )
        bm25_fallback = bm25
        dense_docs, bm25_docs = await asyncio.gather(
            asyncio.to_thread(fallback.invoke, query),
            asyncio.to_thread(bm25_fallback.invoke, query),
        )
        results = _rrf_fuse(dense_docs, bm25_docs, k=k, skip_cohesion=False)
        print(f"[HybridRetriever] Fallback search: {len(results)} chunks (class-only)")
        return results

    fuse_start = time.perf_counter()
    results = _rrf_fuse(dense_docs, bm25_docs, k=k, skip_cohesion=bool(did))
    _log_timing(f"rrf_fuse[{cid}]", fuse_start)
    print(f"[HybridRetriever] Hybrid search: {len(results)} chunks (doc_id={did or 'all'})")
    return results
