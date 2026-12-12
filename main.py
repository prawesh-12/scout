import os
from uuid import uuid4

from anthropic import APIError as AnthropicError
from dotenv import load_dotenv
from groq import APIError as GroqError
from langchain_anthropic import ChatAnthropic
from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langchain_groq import ChatGroq
from langgraph.types import Command
from pydantic import ValidationError

from scout.graph import build_graph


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
            model=os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"), temperature=0
        )
    return ChatAnthropic(
        model=os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-6"), temperature=0
    )


def main() -> None:
    load_dotenv()
    try:
        model = create_model()
    except ValueError as error:
        raise SystemExit(str(error)) from None
    graph = build_graph(model)
    config = {"configurable": {"thread_id": str(uuid4())}}
    request = input("Which role and location are you hiring for? ").strip()
    try:
        result = graph.invoke({"original_request": request, "broaden_count": 0}, config)
        while result.get("__interrupt__"):
            questions = result["__interrupt__"][0].value
            answers = {question: input(question + " ") for question in questions}
            result = graph.invoke(Command(resume=answers), config)
    except (GroqError, AnthropicError):
        raise SystemExit(
            "Model request failed. Check credentials, model name and quota."
        ) from None
    except (ValidationError, OutputParserException):
        raise SystemExit(
            "The model returned an invalid response. Please try again."
        ) from None

    if "search_plan" in result:
        hiring = result["hiring_request"]
        print(f"Searching for {hiring.role} in {hiring.location}")
    for note in result.get("run_notes", []):
        print(note)
    if result.get("stop_reason"):
        print(result["stop_reason"])
    jobs = result.get("postings", [])
    if not jobs:
        if not result.get("stop_reason"):
            print("No relevant postings found after three searches.")
        return
    plan = result["search_plan"]
    if len(jobs) < plan.target:
        print(f"Limited results: {len(jobs)} of {plan.target} requested postings.")
    for job in jobs:
        print(f"{job.title} | {job.employer or 'Unknown employer'} | {job.location}")
        print(job.url)


if __name__ == "__main__":
    main()
