from uuid import uuid4

from anthropic import APIError as AnthropicError
from dotenv import load_dotenv
from groq import APIError as GroqError
from langchain_core.exceptions import OutputParserException
from langgraph.types import Command
from pydantic import ValidationError

from scout.graph import build_graph
from scout.providers import create_model
from scout.schemas import AgentState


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

    print_results(result)


def print_results(result: AgentState) -> None:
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
