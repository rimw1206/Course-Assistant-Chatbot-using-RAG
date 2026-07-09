"""Configuration Management - Centralized environment variable loading."""

import os
from dotenv import load_dotenv

load_dotenv()

# ==================== CHROMA DATABASE ====================
CHROMA_HOST = os.getenv("CHROMA_HOST", "localhost")
CHROMA_PORT = os.getenv("CHROMA_PORT", "8000")
CHROMA_TOKEN = os.getenv("CHROMA_TOKEN")

# ==================== EMBEDDINGS ====================
EMBEDDING_MODEL_NAME = os.getenv("EMBEDDING_MODEL", "gemini-embedding-2-preview")
EMBEDDING_DIMENSION = int(os.getenv("EMBEDDING_DIMENSION", "1024"))

# ==================== DOCUMENT INGEST ====================
CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", "800"))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP", "150"))
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "./uploads")
EMBED_BATCH_SIZE = int(os.getenv("EMBED_BATCH_SIZE", "32"))

# ==================== RAG ====================
MMR_LAMBDA = float(os.getenv("CHROMA_MMR_LAMBDA", "0.5"))

# ==================== MEMORY / COMPRESSION ====================
SUMMARIZE_MODEL = os.getenv("SUMMARIZE_MODEL", "gemma-4-31b-it")
COMPRESSION_THRESHOLD = int(os.getenv("MEMORY_COMPRESSION_THRESHOLD", "10"))
BUFFER_SIZE = int(os.getenv("MEMORY_BUFFER_SIZE", "4"))
SEMANTIC_TOP_K = int(os.getenv("MEMORY_SEMANTIC_TOP_K", "3"))
CHAT_HISTORY_COLLECTION = "chat_history"

# ==================== BACKEND INTEGRATION ====================
BACKEND_INTERNAL_URL = os.getenv("BACKEND_INTERNAL_URL", "http://backend:5000")
INTERNAL_API_SECRET = os.getenv("INTERNAL_API_SECRET", "internal-secret-change-me")

# ==================== DEFAULT COLLECTIONS ====================
DEFAULT_COLLECTION_NAME = "course_materials"
