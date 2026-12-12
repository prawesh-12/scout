import os

from anthropic import APIError as AnthropicError
from groq import APIError as GroqError
from groq import BadRequestError as GroqBadRequestError
from langchain_anthropic import ChatAnthropic
from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_groq import ChatGroq
from pydantic import BaseModel, ValidationError

MODEL_ERRORS = (AnthropicError, GroqError)


def create_model() -> BaseChatModel:
    provider = os.getenv("LLM_PROVIDER", "groq").lower()
    if provider not in {"groq", "anthropic"}:
        raise ValueError("Set LLM_PROVIDER to groq or anthropic.")
    required = [f"{provider.upper()}_API_KEY", "ADZUNA_APP_ID", "ADZUNA_APP_KEY"]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise ValueError("Missing settings in .env: " + ", ".join(missing))
    if provider == "groq":
        return ChatGroq(
            model=os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"), temperature=0
        )
    return ChatAnthropic(
        model=os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-6"), temperature=0
    )


def structured(model: BaseChatModel, schema: type[BaseModel]):
    """Ask the model for a schema object and retry once if the reply does not fit."""
    return model.with_structured_output(schema).with_retry(
        retry_if_exception_type=(ValidationError, OutputParserException, GroqBadRequestError),
        stop_after_attempt=2,
    )
