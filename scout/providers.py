import os
from dataclasses import dataclass

from anthropic import APIError as AnthropicError
from google.genai.errors import APIError as GeminiError
from groq import APIError as GroqError
from groq import BadRequestError as GroqBadRequestError
from langchain_anthropic import ChatAnthropic
from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_core.tools import BaseTool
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
            "fallback": fallback_name(provider),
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


@dataclass(frozen=True)
class Models:
    primary: BaseChatModel
    fallback: BaseChatModel | None = None

    def in_order(self) -> list[BaseChatModel]:
        return [model for model in (self.primary, self.fallback) if model]


def fallback_provider(primary: str) -> str | None:
    chosen = os.getenv("FALLBACK_PROVIDER", "").lower()
    if chosen == "none":
        return None
    if chosen:
        return chosen if chosen != primary else None
    for provider, (_, key, *_rest) in PROVIDERS.items():
        if provider != primary and os.getenv(key):
            return provider
    return None


def create_models(provider: str | None = None) -> Models:
    provider = (provider or os.getenv("LLM_PROVIDER", "groq")).lower()
    primary = create_model(provider)
    backup = fallback_provider(provider)
    try:
        fallback = create_model(backup) if backup else None
    except ValueError:
        fallback = None
    return Models(primary, fallback)


def structured_one(model: BaseChatModel, schema: type[BaseModel]):
    """Ask one model for a schema object and retry once if the reply does not fit.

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


def structured(models: Models, schema: type[BaseModel]):
    chains = [structured_one(model, schema) for model in models.in_order()]
    return chains[0].with_fallbacks(chains[1:]) if len(chains) > 1 else chains[0]


def with_tool(models: Models, tool: BaseTool):
    callers = [m.bind_tools([tool], tool_choice=tool.name) for m in models.in_order()]
    return callers[0].with_fallbacks(callers[1:]) if len(callers) > 1 else callers[0]


def fallback_name(provider: str) -> str | None:
    backup = fallback_provider(provider)
    if backup not in PROVIDERS or not os.getenv(PROVIDERS[backup][1]):
        return None
    return PROVIDERS[backup][0]
