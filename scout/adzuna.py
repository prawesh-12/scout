import os
import time

import httpx
from langchain_core.tools import ToolException, tool
from pydantic import ValidationError

from scout.schemas import JobPosting

# The countries Adzuna has job data for, checked against the live API.
ADZUNA_COUNTRIES = {
    "at": "Austria",
    "au": "Australia",
    "be": "Belgium",
    "br": "Brazil",
    "ca": "Canada",
    "ch": "Switzerland",
    "de": "Germany",
    "es": "Spain",
    "fr": "France",
    "gb": "United Kingdom",
    "in": "India",
    "it": "Italy",
    "mx": "Mexico",
    "nl": "Netherlands",
    "nz": "New Zealand",
    "pl": "Poland",
    "sg": "Singapore",
    "us": "United States",
    "za": "South Africa",
}


def parse_posting(row: dict) -> JobPosting:
    return JobPosting(
        source_id=str(row["id"]),
        url=(row.get("redirect_url") or "").split("?")[0],
        title=row["title"],
        employer=(row.get("company") or {}).get("display_name"),
        location=row["location"]["display_name"],
        created=row.get("created"),
        description=row.get("description") or "",
        salary_min=row.get("salary_min"),
        salary_max=row.get("salary_max"),
        salary_is_predicted=row.get("salary_is_predicted"),
    )


def fetch_page(country: str, params: dict) -> list[dict]:
    url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/1"
    for attempt in range(2):
        if attempt:
            time.sleep(1)
        try:
            response = httpx.get(url, params=params, timeout=10)
        except httpx.TimeoutException:
            error = "Adzuna timed out."
            continue
        except httpx.RequestError:
            error = "Could not connect to Adzuna."
            continue

        if response.status_code == 429:
            error = "Adzuna rate limit reached."
            continue
        if response.status_code >= 500:
            error = "Adzuna is temporarily unavailable."
            continue
        if response.status_code != 200:
            raise ToolException(f"Adzuna rejected the search ({response.status_code}).")
        try:
            rows = response.json()["results"]
        except (ValueError, KeyError, TypeError):
            raise ToolException("Invalid Adzuna response.") from None
        if not isinstance(rows, list):
            raise ToolException("Expected a list of job postings.")
        return rows
    raise ToolException(error)


@tool
def search_jobs(
    title: str, location: str, country: str, days_back: int
) -> list[JobPosting]:
    """Search Adzuna using one planned title, location, country code and age limit."""
    rows = fetch_page(
        country,
        {
            "app_id": os.environ["ADZUNA_APP_ID"],
            "app_key": os.environ["ADZUNA_APP_KEY"],
            "what": title,
            "where": location,
            "max_days_old": days_back,
            "results_per_page": 50,
        },
    )
    postings = []
    for row in rows:
        try:
            postings.append(parse_posting(row))
        except (KeyError, TypeError, AttributeError, ValidationError):
            continue
    if rows and not postings:
        raise ToolException("Adzuna returned only unreadable postings.")
    return postings
