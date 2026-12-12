import httpx
import pytest
from langchain_core.tools import ToolException

from scout.adzuna import search_jobs
from scout.matching import merge_postings
from scout.schemas import SearchPlan

QUERY = {
    "title": "Data Analyst",
    "location": "Bangalore",
    "country": "in",
    "days_back": 30,
}


@pytest.fixture
def responses(monkeypatch):
    monkeypatch.setenv("ADZUNA_APP_ID", "offline")
    monkeypatch.setenv("ADZUNA_APP_KEY", "offline")
    monkeypatch.setattr("scout.adzuna.time.sleep", lambda seconds: None)
    queue = []

    def get(url, params, timeout):
        result = queue.pop(0)
        if isinstance(result, Exception):
            raise result
        return result

    monkeypatch.setattr(httpx, "get", get)
    return queue


@pytest.mark.parametrize(
    "failure, reason",
    [
        (httpx.TimeoutException("timeout"), "timed out"),
        (httpx.Response(429), "rate limit"),
        (httpx.Response(503), "unavailable"),
    ],
)
def test_transient_failure_retries_once(responses, failure, reason):
    responses.extend([failure, failure])
    with pytest.raises(ToolException, match=reason):
        search_jobs.invoke(QUERY)
    assert not responses


def test_authentication_error_does_not_retry(responses):
    responses.append(httpx.Response(401))
    with pytest.raises(ToolException, match="401"):
        search_jobs.invoke(QUERY)


def test_empty_page_after_retry_is_a_valid_result(responses):
    responses.extend([httpx.Response(503), httpx.Response(200, json={"results": []})])
    assert search_jobs.invoke(QUERY) == []


def test_keep_relevant_unique_jobs_with_missing_salary(responses):
    row = {
        "id": "1",
        "title": "Senior Data Analyst",
        "location": {"display_name": "Bengaluru, Karnataka"},
        "redirect_url": "https://example.org/jobs/1?tracking=first",
    }
    rows = [
        row,
        {},
        {
            **row,
            "id": "2",
            "redirect_url": "https://example.org/jobs/1?tracking=second",
        },
        {**row, "id": "3", "redirect_url": "", "title": "Civil Engineer"},
        {**row, "id": "4", "redirect_url": "", "location": {"display_name": "Mumbai"}},
    ]
    responses.append(httpx.Response(200, json={"results": rows}))
    plan = SearchPlan(titles=["Data Analyst"], location="Bangalore", country="in")
    jobs = merge_postings([], search_jobs.invoke(QUERY), plan)
    assert [job.source_id for job in jobs] == ["1"]
    assert jobs[0].salary_min is None
    assert jobs[0].salary_is_predicted is None
