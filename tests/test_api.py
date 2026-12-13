import importlib

from fastapi.testclient import TestClient

from tests.fakes import draft, facts, intake, offline_graph, search


def client_with(monkeypatch, replies, pages=()):
    graph, searches = offline_graph(monkeypatch, replies, pages)
    api = importlib.import_module("api")
    monkeypatch.setattr(api, "graph_for", lambda provider: graph)
    return TestClient(api.app), searches


def test_page_can_pause_resume_and_receive_brief(monkeypatch):
    question = "Which discipline and city?"
    replies = [
        intake(None, "Texas", "us", [question]),
        intake("Data Analyst", "Bangalore", "in"),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        facts(range(20)),
        facts(range(20, 30)),
        draft(),
    ]
    client, searches = client_with(monkeypatch, replies, [range(30)])
    paused = client.post("/api/runs", json={"request": "Engineer, Texas"}).json()
    assert paused["status"] == "questions"
    assert paused["questions"] == [question]
    assert not searches

    url = f"/api/runs/{paused['thread_id']}/answers"
    done = client.post(url, json={"answers": {question: "Data Analyst"}}).json()
    assert done["status"] == "done"
    assert done["brief"]["analysis"]["posting_count"] == 30
    assert done["markdown"].startswith("# Talent market brief")
    assert "30 unique in total" in done["search_notes"][0]


def test_answers_for_unknown_run_are_rejected(monkeypatch):
    client, _ = client_with(monkeypatch, [])
    response = client.post("/api/runs/missing/answers", json={"answers": {}})
    assert response.status_code == 404


def test_providers_report_which_keys_are_set(monkeypatch):
    client, _ = client_with(monkeypatch, [])
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    available = {p["id"]: p["available"] for p in client.get("/api/providers").json()}
    assert available == {"groq": True, "gemini": False, "anthropic": False}
