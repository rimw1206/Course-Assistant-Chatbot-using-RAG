"""Health Router - /health and /debug/rag-status endpoints."""

import os
from typing import Any, Dict
from fastapi import APIRouter

from core.database import get_chroma_client
from core.config import CHROMA_HOST, CHROMA_PORT

router = APIRouter(prefix="", tags=["health"])


@router.get("/health")
def health():
    """Health check endpoint."""
    return {"status": "ok"}


@router.get("/debug/rag-status")
def rag_status(collection_name: str = "course_materials"):
    """
    Debug endpoint to check ChromaDB connection and collection status.

    Useful for troubleshooting when /chat-stream returns 'Không có trong tài liệu'.
    """
    host = CHROMA_HOST
    port = CHROMA_PORT
    out: Dict[str, Any] = {
        "chroma_host": host,
        "chroma_port": port,
        "collection_name": collection_name,
        "chunk_count": None,
        "reachable": False,
        "hint": None,
    }
    try:
        chroma_client = get_chroma_client()
        col = chroma_client.get_collection(name=collection_name)
        out["chunk_count"] = col.count()
        out["reachable"] = True
        if out["chunk_count"] == 0:
            out["hint"] = (
                "Collection rỗng: chưa có vector. Hãy upload PDF qua backend (hoặc gọi POST /ingest sau khi có file), "
                "và đảm bảo ChromaDB đang chạy (Docker: chromadb:8000, máy local: localhost:8000)."
            )
    except Exception as e:
        out["error"] = str(e)
        out["hint"] = (
            "Không kết nối được ChromaDB. Kiểm tra CHROMA_HOST/CHROMA_PORT, firewall, và container chromadb có chạy không "
            "(docker compose --profile ai up)."
        )
    return out
