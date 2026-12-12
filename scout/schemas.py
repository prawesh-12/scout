from typing import TypedDict

from pydantic import BaseModel, Field


class HiringRequest(BaseModel):
    role: str | None
    location: str | None
    country: str | None
    seniority: str | None
    work_arrangement: str | None
    currency: str | None
    questions: list[str] = Field(max_length=3)


class TitleOptions(BaseModel):
    alternatives: list[str] = Field(min_length=1, max_length=3)


class SearchPlan(BaseModel):
    titles: list[str]
    location: str
    country: str = Field(pattern=r"^[a-z]{2}$")
    days_back: int = 30
    target: int = 30


class JobPosting(BaseModel):
    source_id: str
    url: str
    title: str = Field(min_length=1)
    employer: str | None
    location: str
    created: str | None
    description: str
    salary_min: float | None
    salary_max: float | None
    salary_is_predicted: bool | None


class AgentState(TypedDict, total=False):
    original_request: str
    hiring_request: HiringRequest
    questions: list[str]
    clarifications: list[dict[str, str]]
    search_plan: SearchPlan
    broaden_count: int
    postings: list[JobPosting]
    run_notes: list[str]
    stop_reason: str
