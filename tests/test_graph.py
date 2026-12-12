import httpx
import pytest
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from langgraph.types import Command

from main import create_model, main
from scout.graph import build_graph

THREAD = {"configurable": {"thread_id": "recruiter"}}
CLEAR = {"original_request": "Data Analyst, Bangalore", "broaden_count": 0}
VAGUE = {"original_request": "Engineer, Texas", "broaden_count": 0}


def intake(role="Data Analyst", location="Bangalore", country="in", questions=None):
    return "HiringRequest", {
        "role": role,
        "location": location,
        "country": country,
        "questions": questions or [],
        "seniority": None,
        "work_arrangement": None,
        "currency": None,
    }


def search(title="Data Analyst", location="Bangalore", country="in", days=30):
    return "search_jobs", {
        "title": title,
        "location": location,
        "country": country,
        "days_back": days,
    }


def offline_graph(monkeypatch, replies, pages=(), provider="groq"):
    monkeypatch.setenv("LLM_PROVIDER", provider)
    for key in ("GROQ_API_KEY", "ANTHROPIC_API_KEY", "ADZUNA_APP_ID", "ADZUNA_APP_KEY"):
        monkeypatch.setenv(key, "offline")
    model = create_model()
    responses = iter(replies)
    searches = []

    def generate(self, messages, **kwargs):
        name, args = next(responses)
        message = AIMessage(
            content=[{"type": "tool_use", "id": "call", "name": name, "input": args}],
            tool_calls=[{"id": "call", "name": name, "args": args}],
        )
        return ChatResult(generations=[ChatGeneration(message=message)])

    def fetch(url, params, timeout):
        ids = pages[len(searches)]
        searches.append(params)
        if ids is None:
            return httpx.Response(403)
        rows = [
            {
                "id": str(i),
                "title": params["what"],
                "location": {"display_name": params["where"]},
                "redirect_url": f"https://example.com/jobs/{i}",
            }
            for i in ids
        ]
        return httpx.Response(200, json={"results": rows})

    monkeypatch.setattr(type(model), "_generate", generate)
    monkeypatch.setattr(httpx, "get", fetch)
    return build_graph(model), searches


@pytest.mark.parametrize("provider", ["groq", "anthropic"])
def test_clear_request_reaches_target_without_pausing(monkeypatch, provider):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [range(30)], provider)
    result = graph.invoke(CLEAR, THREAD)
    assert len(result["postings"]) == 30
    assert len(searches) == 1
    assert not result.get("__interrupt__")


def test_resume_uses_answers_before_search(monkeypatch):
    question = "Which discipline and city?"
    replies = [
        intake(None, "Texas", "us", [question]),
        intake("Backend Engineer", "Austin", "us"),
        ("TitleOptions", {"alternatives": ["Backend Developer"]}),
        search("Backend Engineer", "Austin", "us"),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [range(30)])
    paused = graph.invoke(VAGUE, THREAD)
    assert paused["__interrupt__"][0].value == [question]
    assert not searches
    answers = {question: "Backend Engineer in Austin"}
    result = graph.invoke(Command(resume=answers), THREAD)
    assert result["clarifications"] == [answers]
    assert searches[0]["where"] == "Austin"
    assert searches[0]["what"] == "Backend Engineer"


def test_vague_answers_stop_after_one_follow_up(monkeypatch):
    question = "Which discipline?"
    graph, searches = offline_graph(
        monkeypatch, [intake(None, "Texas", "us", [question])] * 3
    )
    graph.invoke(VAGUE, THREAD)
    for answer in ("Any", "Not sure"):
        result = graph.invoke(Command(resume={question: answer}), THREAD)
    assert result["stop_reason"]
    assert not searches


def test_sparse_search_keeps_unique_matches_across_three_rounds(monkeypatch):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        search("Data Specialist"),
        search("Data Specialist", days=60),
    ]
    graph, searches = offline_graph(
        monkeypatch, replies, [range(12), range(8, 18), range(18, 23)]
    )
    result = graph.invoke(CLEAR, THREAD)
    assert [query["max_days_old"] for query in searches] == [30, 30, 60]
    assert len(result["postings"]) == 23
    assert result["broaden_count"] == 2


def test_wrong_location_is_blocked_before_http_request(monkeypatch):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(location="Delhi"),
    ]
    graph, searches = offline_graph(monkeypatch, replies)
    result = graph.invoke(CLEAR, THREAD)
    assert result["stop_reason"]
    assert not searches


def test_failed_retry_preserves_first_page(monkeypatch):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        search("Data Specialist"),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [[1, 2], None])
    result = graph.invoke(CLEAR, THREAD)
    assert len(searches) == 2
    assert len(result["postings"]) == 2
    assert "403" in result["stop_reason"]


def test_cli_reports_empty_search_after_resume(monkeypatch, capsys):
    replies = [
        intake(None, None, None, ["Which job and city?"]),
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        search("Data Specialist"),
        search("Data Specialist", days=60),
    ]
    _, searches = offline_graph(monkeypatch, replies, [[], [], []])
    answers = iter(["Analyst", "Data Analyst in Bangalore"])
    monkeypatch.setattr("builtins.input", lambda prompt: next(answers))
    main()
    output = capsys.readouterr().out
    assert "Data Analyst in Bangalore" in output
    assert "No relevant postings" in output
    assert len(searches) == 3
