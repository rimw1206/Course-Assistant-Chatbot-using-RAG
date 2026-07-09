"""Quiz Router - /generate-quiz endpoint."""

from fastapi import APIRouter

from models.schemas import GenerateQuizRequest
from services.quiz_service import generate_quiz

router = APIRouter(prefix="", tags=["quiz"])


@router.post("/generate-quiz")
async def generate_quiz_endpoint(req: GenerateQuizRequest):
    """
    Generate quiz questions from documents in ChromaDB.

    Returns: { "questions": [ { question, options, answer, explanation }, ... ] }
    """
    return generate_quiz(req)
