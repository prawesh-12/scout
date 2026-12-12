import sys
from pathlib import Path
from uuid import uuid4

from dotenv import load_dotenv
from langchain_core.exceptions import OutputParserException
from langgraph.types import Command
from pydantic import ValidationError

from scout.graph import build_graph
from scout.providers import MODEL_ERRORS, create_model
from scout.report import render_markdown, save_brief


def main(output_folder: str = "output") -> None:
    load_dotenv()
    graph = build_graph(create_model())
    config = {"configurable": {"thread_id": str(uuid4())}}
    request = input("Which role and location are you hiring for? ").strip()
    result = graph.invoke({"original_request": request, "broaden_count": 0}, config)

    while result.get("__interrupt__"):
        questions = result["__interrupt__"][0].value
        answers = {question: input(question + " ") for question in questions}
        result = graph.invoke(Command(resume=answers), config)

    if result.get("brief"):
        save_brief(Path(output_folder), result)
        print(render_markdown(result["brief"]))
        print(f"Saved request.json, brief.json and brief.md in {output_folder}/")
        return
    for note in result.get("run_notes", []):
        print(note)
    print(result.get("stop_reason") or "No relevant postings found.")


if __name__ == "__main__":
    try:
        main(*sys.argv[1:2])
    except MODEL_ERRORS:
        raise SystemExit("Check model, API key and quota.") from None
    except (ValidationError, OutputParserException):
        raise SystemExit("Invalid model response. Try again.") from None
    except ValueError as error:
        raise SystemExit(str(error)) from None
