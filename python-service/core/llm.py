"""LLM Service - Factory for creating LLM instances."""

from langchain_google_genai import ChatGoogleGenerativeAI
from core.config import SUMMARIZE_MODEL


def get_llm(model_name: str, streaming: bool = False, temperature: float = 0.3):
    """
    Create a ChatGoogleGenerativeAI instance.

    Args:
        model_name: Model name (e.g., "gemini-2.5-flash")
        streaming: Enable streaming responses
        temperature: Sampling temperature (0-1)

    Returns:
        ChatGoogleGenerativeAI instance
    """
    return ChatGoogleGenerativeAI(
        model=model_name, streaming=streaming, temperature=temperature
    )


def get_summarizer_llm():
    """
    Get LLM for summarization tasks (Gemma 4 31B).

    Returns:
        ChatGoogleGenerativeAI instance configured for summarization
    """
    return ChatGoogleGenerativeAI(
        model=SUMMARIZE_MODEL, temperature=0.2, streaming=False
    )
