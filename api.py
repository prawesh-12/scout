import os
from pathlib import Path
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from langchain_core.exceptions import OutputParserException
from langgraph.types import Command
from pydantic import BaseModel, Field, ValidationError

from scout.graph import build_graph, new_checkpointer, run_config
from scout.memory import forget_preferences, load_preferences, new_store
from scout.providers import MODEL_ERRORS, create_models, list_providers
from scout.report import render_markdown
from scout.schemas import PlanEdit

load_dotenv()
app = FastAPI(title="Talent Market Scout")
checkpointer = new_checkpointer()
store = new_store()
graphs = {}
threads: dict[str, tuple[str, str]] = {}


def graph_for(provider: str):
    """Build one graph per provider. They share memory, so any can be resumed."""
    if provider not in graphs:
        try:
            graphs[provider] = build_graph(create_models(provider), checkpointer, store)
        except ValueError as error:
            raise HTTPException(400, str(error)) from None
    return graphs[provider]


class StartRun(BaseModel):
    request: str = Field(min_length=3)
    provider: str | None = None
    user_id: str = Field(default="anonymous", min_length=1, max_length=64)


class Answers(BaseModel):
    answers: dict[str, str]


def run_graph(thread_id: str, graph_input) -> dict:
    """Run the graph until it pauses or ends, then describe what the page shows."""
    provider, user = threads[thread_id]
    try:
        result = graph_for(provider).invoke(graph_input, run_config(thread_id, user))
    except MODEL_ERRORS:
        raise HTTPException(502, "Check model, API key and quota.") from None
    except (ValidationError, OutputParserException):
        raise HTTPException(502, "Invalid model response. Try again.") from None

    if result.get("__interrupt__"):
        pause = result["__interrupt__"][0].value
        if pause["type"] == "plan":
            return {"thread_id": thread_id, "status": "plan", "plan": pause["plan"]}
        return {
            "thread_id": thread_id,
            "status": "questions",
            "questions": pause["questions"],
        }
    if result.get("brief"):
        brief = result["brief"]
        return {
            "thread_id": thread_id,
            "status": "done",
            "brief": brief.model_dump(),
            "markdown": render_markdown(brief),
            "search_notes": result.get("run_notes", []),
        }
    return {
        "thread_id": thread_id,
        "status": "stopped",
        "message": result.get("stop_reason") or "No relevant postings found.",
        "notes": result.get("run_notes", []),
    }


def resume(thread_id: str, pause_node: str, reply) -> dict:
    if thread_id not in threads:
        raise HTTPException(404, "No paused run with this ID. Start a new request.")
    config = run_config(thread_id)
    paused = graph_for(threads[thread_id][0]).get_state(config).next
    if pause_node not in paused:
        raise HTTPException(404, "No paused run with this ID. Start a new request.")
    return run_graph(thread_id, Command(resume=reply))


@app.get("/api/providers")
def providers() -> list[dict]:
    return list_providers()


@app.post("/api/runs")
def start_run(body: StartRun) -> dict:
    thread_id = str(uuid4())
    threads[thread_id] = (
        body.provider or os.getenv("LLM_PROVIDER", "groq"),
        body.user_id,
    )
    request = {
        "original_request": body.request.strip(),
        "broaden_count": 0,
        "review_plan": True,
    }
    return run_graph(thread_id, request)


@app.post("/api/runs/{thread_id}/answers")
def answer_questions(thread_id: str, body: Answers) -> dict:
    return resume(thread_id, "ask_questions", body.answers)


@app.post("/api/runs/{thread_id}/plan")
def review_plan(thread_id: str, body: PlanEdit) -> dict:
    return resume(thread_id, "review_plan", body.model_dump())


@app.get("/api/memory/{user_id}")
def read_memory(user_id: str) -> dict:
    return load_preferences(store, user_id).model_dump()


@app.delete("/api/memory/{user_id}")
def clear_memory(user_id: str) -> dict:
    forget_preferences(store, user_id)
    return {"cleared": True}


WEB_BUILD = Path(__file__).parent / "web" / "dist"
if WEB_BUILD.exists():
    app.mount("/", StaticFiles(directory=WEB_BUILD, html=True), name="web")
