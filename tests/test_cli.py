from main import main
from tests.fakes import draft, facts, intake, offline_graph, search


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
    answers = iter(["Analyst", "Data Analyst in Bangalore", ""])
    monkeypatch.setattr("builtins.input", lambda prompt: next(answers))
    main()
    output = capsys.readouterr().out
    assert "Data Analyst in Bangalore" in output
    assert "No relevant postings" in output
    assert len(searches) == 3


def test_cli_saves_request_and_both_brief_formats(monkeypatch, capsys, tmp_path):
    replies = [
        intake(),
        ("TitleOptions", {"alternatives": ["Data Specialist"]}),
        search(),
        facts(),
        facts(),
        draft(),
    ]
    offline_graph(monkeypatch, replies, [range(30)])
    answers = iter(["Data Analyst, Bangalore", "e", "", "", "45", ""])
    monkeypatch.setattr("builtins.input", lambda prompt: next(answers))
    main(str(tmp_path))
    output = capsys.readouterr().out
    assert "## Hiring outlook" in output
    assert "days back from 30 to 45" in output
    for name in ("request.json", "brief.json", "brief.md"):
        assert (tmp_path / name).exists()
