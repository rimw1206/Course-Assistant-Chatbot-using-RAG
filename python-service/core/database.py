"""Database Service - ChromaDB Singleton and Vector Store Access."""

import chromadb
from chromadb.config import Settings
from langchain_community.vectorstores.chroma import Chroma
from core.config import CHROMA_HOST, CHROMA_PORT
from core.embeddings import get_doc_embeddings, get_query_embeddings

# ==================== SINGLETON INSTANCES ====================
_chroma_client = None


def get_chroma_client():
    """Get or create ChromaDB HTTP client singleton."""
    global _chroma_client
    if _chroma_client is None:
        _chroma_client = chromadb.HttpClient(
            host=CHROMA_HOST, port=CHROMA_PORT, settings=Settings()
        )
    return _chroma_client


def get_vector_db(collection_name: str, embedding_type: str = "query"):
    """
    Get Langchain Chroma vector store wrapper.

    Args:
        collection_name: Name of the collection
        embedding_type: "doc" for documents, "query" for queries (default: "query")

    Returns:
        Langchain Chroma vector store instance
    """
    embedding_func = (
        get_doc_embeddings()
        if embedding_type == "doc"
        else get_query_embeddings()
    )

    return Chroma(
        client=get_chroma_client(),
        collection_name=collection_name,
        embedding_function=embedding_func,
    )
