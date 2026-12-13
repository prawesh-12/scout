import pytest
from langgraph.types import Command

from tests.fakes import draft, facts, intake, offline_graph, search

THREAD = {"configurable": {"thread_id": "recruiter"}}
CLEAR = {"original_request": "Data Analyst, Bangalore", "broaden_count": 0}
VAGUE = {"original_request": "Engineer, Texas", "broaden_count": 0}


@pytest.mark.parametrize("provider", ["groq", "anthropic"])
def test_clear_request_reaches_target_without_pausing(monkeypatch, provider):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        facts(range(20)),
        facts(range(20, 30)),
        draft(),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [range(30)], provider)
    result = graph.invoke(CLEAR, THREAD)
    assert len(result["postings"]) == 30
    assert result["brief"].analysis.posting_count == 30
    assert result["brief"].insights[0].confidence == "High"
    saved = graph.get_state(THREAD).values
    assert saved["postings"][0].title == "Data Analyst"
    assert len(searches) == 1
    assert not result.get("__interrupt__")


def test_resume_uses_answers_before_search(monkeypatch):
    question = "Which discipline and city?"
    replies = [
        intake(None, "Texas", "us", [question]),
        intake("Backend Engineer", "Austin", "us"),
        ("TitleOptions", {"alternatives": ["Backend Developer"]}),
        search("Backend Engineer", "Austin", "us"),
        facts(range(20)),
        facts(range(20, 30)),
        draft("Backend Engineer"),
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
    assert any("Backend Engineer in Austin" in n for n in result["brief"].run_notes)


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
        facts(range(20)),
        facts(range(20, 23)),
        draft(),
    ]
    graph, searches = offline_graph(
        monkeypatch, replies, [range(12), range(8, 18), range(18, 23)]
    )
    result = graph.invoke(CLEAR, THREAD)
    assert [query["max_days_old"] for query in searches] == [30, 30, 60]
    assert len(result["postings"]) == 23
    assert result["broaden_count"] == 2
    brief = result["brief"]
    assert brief.analysis.posting_count == 23
    assert brief.insights[0].confidence == "Medium"
    assert any("below the target" in note for note in brief.run_notes)


def test_failed_retry_analyses_earlier_matches(monkeypatch):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        search("Data Specialist"),
        facts([1, 2]),
        draft(),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [[1, 2], None])
    result = graph.invoke(CLEAR, THREAD)
    assert len(searches) == 2
    assert not result.get("stop_reason")
    assert result["brief"].analysis.posting_count == 2
    assert any("403" in note for note in result["brief"].run_notes)


def test_search_that_always_fails_stops_after_the_wider_searches(monkeypatch):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        search("Data Specialist"),
        search("Data Specialist", days=60),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [None, None, None])
    result = graph.invoke(CLEAR, THREAD)
    assert "403" in result["stop_reason"]
    assert "brief" not in result
    assert len(searches) == 3


def test_failed_first_search_recovers_with_the_wider_search(monkeypatch):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        search("Data Specialist"),
        facts(range(20)),
        facts(range(20, 30)),
        draft(),
    ]
    graph, _ = offline_graph(monkeypatch, replies, [None, range(30)])
    result = graph.invoke(CLEAR, THREAD)
    assert result["brief"].analysis.posting_count == 30
    assert result["run_notes"][0].startswith("Search failed:")


def test_malformed_model_reply_is_retried_once(monkeypatch):
    broken = ("HiringRequest", {"role": "Data Analyst"})
    graph, _ = offline_graph(monkeypatch, [broken, intake(None, "Texas", "us", ["Q?"])])
    result = graph.invoke(VAGUE, THREAD)
    assert result["__interrupt__"][0].value == ["Q?"]


def test_search_keeps_plan_filters_when_model_changes_them(monkeypatch):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search("Something Else", "Mumbai", "us", 90),
        facts(range(20)),
        facts(range(20, 30)),
        draft(),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [range(30)])
    result = graph.invoke(CLEAR, THREAD)
    assert searches[0]["what"] == "Data Analyst"
    assert searches[0]["where"] == "Bangalore"
    assert result["brief"].analysis.posting_count == 30


def test_uppercase_country_code_is_normalized_for_search(monkeypatch):
    replies = [
        intake("Design Engineer", "Pune", "IN"),
        ("TitleOptions", {"alternatives": ["Product Design Engineer"]}),
        search("Design Engineer", "Pune", "in"),
        facts(range(20)),
        facts(range(20, 30)),
        draft("Design Engineer"),
    ]
    graph, searches = offline_graph(monkeypatch, replies, [range(30)])
    result = graph.invoke(
        {"original_request": "Engineer, Pune", "broaden_count": 0}, THREAD
    )
    assert searches[0]["where"] == "Pune"
    assert result["brief"].analysis.posting_count == 30


def test_broad_role_asks_for_the_field_even_if_the_model_does_not(monkeypatch):
    graph, searches = offline_graph(
        monkeypatch, [intake("Engineer", "Hyderabad", "in")]
    )
    paused = graph.invoke(
        {"original_request": "Engineer, Hyderabad", "broaden_count": 0}, THREAD
    )
    assert paused["__interrupt__"][0].value == [
        "What kind of engineer are you hiring, for example which field?"
    ]
    assert not searches


def test_country_without_adzuna_data_stops_before_search(monkeypatch):
    graph, searches = offline_graph(
        monkeypatch, [intake("Software Engineer", "Tokyo", "jp")]
    )
    result = graph.invoke(
        {"original_request": "Software Engineer, Tokyo", "broaden_count": 0}, THREAD
    )
    assert result["stop_reason"].startswith("Adzuna has no job data for Tokyo.")
    assert not searches
