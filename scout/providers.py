import os

from anthropic import APIError as AnthropicError
from google.genai.errors import APIError as GeminiError
from groq import APIError as GroqError
from groq import BadRequestError as GroqBadRequestError
from langchain_anthropic import ChatAnthropic
from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_groq import ChatGroq
from pydantic import BaseModel, ValidationError

MODEL_ERRORS = (AnthropicError, GeminiError, GroqError)

# id: (display name, key setting, model setting, default model, chat class)
PROVIDERS = {
    "groq": ("Groq", "GROQ_API_KEY", "GROQ_MODEL", "openai/gpt-oss-120b", ChatGroq),
    "gemini": (
        "Gemini",
        "GEMINI_API_KEY",
        "GEMINI_MODEL",
        "gemini-3.5-flash-lite",
        ChatGoogleGenerativeAI,
    ),
    "anthropic": (
        "Claude",
        "ANTHROPIC_API_KEY",
        "ANTHROPIC_MODEL",
        "claude-sonnet-4-6",
        ChatAnthropic,
    ),
}


def list_providers() -> list[dict]:
    """Describe each provider and whether its key is set, for the web page."""
    return [
        {
            "id": provider,
            "name": name,
            "model": os.getenv(model_setting, default),
            "available": bool(os.getenv(key)),
        }
        for provider, (name, key, model_setting, default, _) in PROVIDERS.items()
    ]


def create_model(provider: str | None = None) -> BaseChatModel:
    provider = (provider or os.getenv("LLM_PROVIDER", "groq")).lower()
    if provider not in PROVIDERS:
        raise ValueError("Set LLM_PROVIDER to " + ", ".join(PROVIDERS) + ".")
    _, key, model_setting, default, chat_class = PROVIDERS[provider]
    required = [key, "ADZUNA_APP_ID", "ADZUNA_APP_KEY"]
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        raise ValueError("Missing settings in .env: " + ", ".join(missing))
    model = os.getenv(model_setting, default)
    if chat_class is ChatGoogleGenerativeAI:
        return chat_class(model=model, temperature=0, api_key=os.getenv(key))
    return chat_class(model=model, temperature=0)


def structured(model: BaseChatModel, schema: type[BaseModel]):
    """Ask the model for a schema object and retry once if the reply does not fit.

    Groq's forced tool call often comes back as plain text, so Groq and Gemini
    use their JSON schema mode. Claude keeps the tool call.
    """
    method = "function_calling" if isinstance(model, ChatAnthropic) else "json_schema"
    return model.with_structured_output(schema, method=method).with_retry(
        retry_if_exception_type=(
            ValidationError,
            OutputParserException,
            GroqBadRequestError,
        ),
        stop_after_attempt=2,
    )
