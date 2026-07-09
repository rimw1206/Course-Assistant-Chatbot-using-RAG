"""Pydantic Models and Schemas for API requests/responses."""

from pydantic import BaseModel, Field
from typing import Optional


class HistoryMessage(BaseModel):
    """Represent a single message in conversation history."""

    role: str  # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    """Request schema for /chat and /chat-stream endpoints."""

    message: str
    collection_name: str = "course_materials"
    model_name: str = "gemini-2.5-flash"
    history: list[HistoryMessage] = []

    # Hybrid Memory fields
    session_id: str = ""
    class_id: str = ""
    user_id: str = ""
    summary: str = ""  # Summary from MongoDB
    summarized_count: int = 0  # Number of messages already summarized

    # Document-aware retrieval
    doc_id: str = ""  # Optional filter by specific document


class IngestRequest(BaseModel):
    """Request schema for /ingest endpoint."""

    docId: str
    classId: str
    filePath: str
    mimeType: str
    fileName: str


class DeleteVectorsRequest(BaseModel):
    """Request schema for /delete-vectors endpoint."""

    doc_id: str = ""
    class_id: str = ""
    file_name: str = ""
    collection_name: str = "course_materials"


class GenerateQuizRequest(BaseModel):
    """Request schema for /generate-quiz endpoint."""

    collection_name: str = "course_materials"
    num_questions: int = Field(default=5, ge=3, le=10)
    topic: str = ""
    difficulty: str = "medium"  # "easy" | "medium" | "hard"
    model_name: str = "gemini-2.5-flash"
    class_id: str = ""  # Optional class filter
