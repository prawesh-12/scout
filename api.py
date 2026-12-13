import os
from pathlib import Path
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from langchain_core.exceptions import OutputParserException
from langgraph.types import Command
from pydantic import BaseModel, Field, ValidationError

from scout.graph import build_graph, new_checkpointer
from scout.providers import MODEL_ERRORS, create_model, list_providers
from scout.report import render_markdown

load_dotenv()
app = FastAPI(title="Talent Market Scout")
checkpointer = new_checkpointer()
graphs = {}
thread_providers: dict[str, str] = {}


def graph_for(provider: str):
    """Build one graph per provider. They share memory, so any can be resumed."""
    if provider not in graphs:
        try:
            graphs[provider] = build_graph(create_model(provider), checkpointer)
        except ValueError as error:
            raise HTTPException(400, str(error)) from None
    return graphs[provider]


class StartRun(BaseModel):
    request: str = Field(min_length=3)
    provider: str | None = None


class Answers(BaseModel):
    answers: dict[str, str]


def run_graph(thread_id: str, graph_input) -> dict:
    """Run the graph until it pauses or ends, then describe what the page shows."""
    config = {"configurable": {"thread_id": thread_id}}
    graph = graph_for(thread_providers[thread_id])
    try:
        result = graph.invoke(graph_input, config)
    except MODEL_ERRORS:
        raise HTTPException(502, "Check model, API key and quota.") from None
    except (ValidationError, OutputParserException):
        raise HTTPException(502, "Invalid model response. Try again.") from None

    if result.get("__interrupt__"):
        questions = result["__interrupt__"][0].value
        return {"thread_id": thread_id, "status": "questions", "questions": questions}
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


@app.get("/api/providers")
def providers() -> list[dict]:
    return list_providers()


@app.post("/api/runs")
def start_run(body: StartRun) -> dict:
    thread_id = str(uuid4())
    thread_providers[thread_id] = body.provider or os.getenv("LLM_PROVIDER", "groq")
    request = {"original_request": body.request.strip(), "broaden_count": 0}
    return run_graph(thread_id, request)


@app.post("/api/runs/{thread_id}/answers")
def answer_questions(thread_id: str, body: Answers) -> dict:
    if thread_id not in thread_providers:
        raise HTTPException(404, "No paused run with this ID. Start a new request.")
    paused = (
        graph_for(thread_providers[thread_id])
        .get_state({"configurable": {"thread_id": thread_id}})
        .next
    )
    if not paused:
        raise HTTPException(404, "No paused run with this ID. Start a new request.")
    return run_graph(thread_id, Command(resume=body.answers))


WEB_BUILD = Path(__file__).parent / "web" / "dist"
if WEB_BUILD.exists():
    app.mount("/", StaticFiles(directory=WEB_BUILD, html=True), name="web")
