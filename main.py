import sys
from pathlib import Path
from uuid import uuid4

from dotenv import load_dotenv
from langchain_core.exceptions import OutputParserException
from langgraph.types import Command
from pydantic import ValidationError

from scout.graph import build_graph, run_config
from scout.memory import new_store
from scout.providers import MODEL_ERRORS, create_models
from scout.report import render_markdown, save_brief
from scout.schemas import PlanEdit

PLAN_FIELDS = {
    "titles": "Titles, comma separated",
    "location": "Location",
    "days_back": "Days back",
    "target": "Target postings",
}


def review_in_terminal(plan: dict) -> dict:
    print(
        f"\nSearch plan: {', '.join(plan['titles'])} in {plan['location']}, "
        f"last {plan['days_back']} days, target {plan['target']} postings."
    )
    if input("Press Enter to run it, or type e to edit: ").strip().lower() != "e":
        return PlanEdit().model_dump()
    while True:
        edit = {}
        for field, label in PLAN_FIELDS.items():
            current = plan[field]
            shown = ", ".join(current) if isinstance(current, list) else current
            value = input(f"{label} [{shown}]: ").strip()
            if value:
                edit[field] = value.split(",") if field == "titles" else value
        try:
            return PlanEdit.model_validate(edit).model_dump()
        except ValidationError as error:
            print(f"Please fix the plan: {error.errors()[0]['msg']}")


def answer_pause(pause: dict) -> dict:
    if pause["type"] == "plan":
        return review_in_terminal(pause["plan"])
    return {question: input(question + " ") for question in pause["questions"]}


def main(output_folder: str = "output") -> None:
    load_dotenv()
    graph = build_graph(create_models(), store=new_store())
    config = run_config(str(uuid4()))
    request = input("Which role and location are you hiring for? ").strip()
    start = {"original_request": request, "broaden_count": 0, "review_plan": True}
    result = graph.invoke(start, config)

    while result.get("__interrupt__"):
        reply = answer_pause(result["__interrupt__"][0].value)
        result = graph.invoke(Command(resume=reply), config)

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
