from main import main
from tests.fakes import intake, offline_graph, search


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
