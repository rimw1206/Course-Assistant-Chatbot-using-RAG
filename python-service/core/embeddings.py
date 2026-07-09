"""Embedding Service - SafeGoogleEmbeddings with REST API Batching."""

import os
import requests
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from core.config import EMBEDDING_MODEL_NAME, EMBEDDING_DIMENSION

# ==================== SINGLETON INSTANCES ====================
_doc_embeddings = None
_query_embeddings = None


class SafeGoogleEmbeddings(GoogleGenerativeAIEmbeddings):
    """
    Custom embedding class with REST API Batching to bypass:
    1. "List index out of range" error in Langchain SDK
    2. Request quota waste when using ThreadPool with embed_query
    """

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        """Batch embedding for documents (RETRIEVAL_DOCUMENT task type)."""
        import os
        import requests

        api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if not api_key and hasattr(self, "google_api_key"):
            api_key = self.google_api_key.get_secret_value()

        # Normalize model name & task type
        model_name = getattr(self, "model", "gemini-embedding-2-preview")
        if model_name.startswith("models/"):
            model_name = model_name[7:]
        task_type = str(getattr(self, "task_type", "RETRIEVAL_DOCUMENT")).upper()
        dim = getattr(self, "output_dimensionality", None)

        # Use secure API key passing via Header
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:batchEmbedContents"
        headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}

        print(f"[Embedding][{task_type}] Batch embedding {len(texts)} chunks...")
        results = []
        batch_limit = 100  # Google API batch limit

        for i in range(0, len(texts), batch_limit):
            batch_texts = texts[i : i + batch_limit]
            requests_payload = []

            for t in batch_texts:
                req = {
                    "model": f"models/{model_name}",
                    "content": {"parts": [{"text": t}]},
                    "taskType": task_type,
                }
                if dim:
                    req["outputDimensionality"] = dim
                requests_payload.append(req)

            try:
                response = requests.post(
                    url, headers=headers, json={"requests": requests_payload}, timeout=60
                )
                data = response.json()
                if response.status_code == 200 and "embeddings" in data:
                    for emb in data["embeddings"]:
                        results.append(emb["values"])
                else:
                    print(f"[SafeGoogleEmbeddings] API Error: {data}")
                    raise ValueError(f"Batch embedding failed: {data}")
            except Exception as e:
                print(f"[SafeGoogleEmbeddings] Exception: {e}")
                raise e

        return results

    def embed_query(self, text: str) -> list[float]:
        """Single query embedding (RETRIEVAL_QUERY task type)."""
        import os
        import requests

        api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if not api_key and hasattr(self, "google_api_key"):
            api_key = self.google_api_key.get_secret_value()

        model_name = getattr(self, "model", "gemini-embedding-2-preview")
        if model_name.startswith("models/"):
            model_name = model_name[7:]
        task_type = str(getattr(self, "task_type", "RETRIEVAL_QUERY")).upper()
        dim = getattr(self, "output_dimensionality", None)

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:embedContent"
        headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}

        req = {
            "model": f"models/{model_name}",
            "content": {"parts": [{"text": text}]},
            "taskType": task_type,
        }
        if dim:
            req["outputDimensionality"] = dim

        try:
            response = requests.post(url, headers=headers, json=req, timeout=30)
            data = response.json()
            if response.status_code == 200 and "embedding" in data:
                return data["embedding"]["values"]
            else:
                print(f"[SafeGoogleEmbeddings] Query API Error: {data}")
                raise ValueError(f"Query embedding failed: {data}")
        except Exception as e:
            print(f"[SafeGoogleEmbeddings] Query Exception: {e}")
            raise e


def _init_embeddings():
    """Initialize embedding singletons on startup."""
    global _doc_embeddings, _query_embeddings

    print(
        f"[Embedding] Initializing Document & Query Embeddings: {EMBEDDING_MODEL_NAME} (dim={EMBEDDING_DIMENSION})..."
    )

    _doc_embeddings = SafeGoogleEmbeddings(
        model=EMBEDDING_MODEL_NAME,
        task_type="retrieval_document",
        output_dimensionality=EMBEDDING_DIMENSION,
    )

    _query_embeddings = SafeGoogleEmbeddings(
        model=EMBEDDING_MODEL_NAME,
        task_type="retrieval_query",
        output_dimensionality=EMBEDDING_DIMENSION,
    )

    print(f"[Embedding] Ready (Singleton, {EMBEDDING_DIMENSION}-dim).")


def get_doc_embeddings():
    """Return embedding singleton for documents (indexing)."""
    if _doc_embeddings is None:
        _init_embeddings()
    return _doc_embeddings


def get_query_embeddings():
    """Return embedding singleton for queries (search)."""
    if _query_embeddings is None:
        _init_embeddings()
    return _query_embeddings
