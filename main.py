from uuid import uuid4

from dotenv import load_dotenv
from langchain_core.exceptions import OutputParserException
from langgraph.types import Command
from pydantic import ValidationError

from scout.graph import build_graph
from scout.providers import MODEL_ERRORS, create_model


def main() -> None:
    load_dotenv()
    graph = build_graph(create_model())
    config = {"configurable": {"thread_id": str(uuid4())}}
    request = input("Which role and location are you hiring for? ").strip()
    result = graph.invoke({"original_request": request, "broaden_count": 0}, config)

    while result.get("__interrupt__"):
        questions = result["__interrupt__"][0].value
        answers = {question: input(question + " ") for question in questions}
        result = graph.invoke(Command(resume=answers), config)

    for note in result.get("run_notes", []):
        print(note)
    jobs = result.get("postings", [])
    if result.get("stop_reason"):
        print(result["stop_reason"])
    elif not jobs:
        print("No relevant postings found.")
    elif len(jobs) < result["search_plan"].target:
        print(f"Limited results: {len(jobs)} of {result['search_plan'].target} jobs.")
    for job in jobs:
        print(f"{job.title} | {job.employer or 'Unknown'} | {job.location}", job.url)


if __name__ == "__main__":
    try:
        main()
    except MODEL_ERRORS:
        raise SystemExit("Check model, API key and quota.") from None
    except (ValidationError, OutputParserException):
        raise SystemExit("Invalid model response. Try again.") from None
    except ValueError as error:
        raise SystemExit(str(error)) from None
