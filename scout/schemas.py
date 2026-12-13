import operator
import re
from typing import Annotated, Literal, TypedDict

from pydantic import BaseModel, Field, field_validator, model_validator

COUNTRY_ALIASES = {
    "india": "in",
    "united states": "us",
    "united states of america": "us",
    "usa": "us",
    "u.s.": "us",
    "u.s": "us",
    "united kingdom": "gb",
    "uk": "gb",
    "great britain": "gb",
    "england": "gb",
    "canada": "ca",
    "australia": "au",
    "germany": "de",
    "france": "fr",
    "netherlands": "nl",
    "singapore": "sg",
    "new zealand": "nz",
    "south africa": "za",
    "ireland": "ie",
    "poland": "pl",
    "brazil": "br",
    "mexico": "mx",
    "italy": "it",
    "spain": "es",
    "austria": "at",
    "switzerland": "ch",
    "belgium": "be",
}


def normalize_country(value: object) -> str | None:
    if value is None:
        return None
    text = str(value).strip().lower()
    if not text:
        return None
    mapped = COUNTRY_ALIASES.get(text, text)
    if re.fullmatch(r"[a-z]{2}", mapped):
        return mapped
    return None


def clean_texts(value: object) -> list[str]:
    """Keep the non-empty strings from a list the model sent, or nothing."""
    if not isinstance(value, list):
        return []
    return [
        str(item).strip() for item in value if item is not None and str(item).strip()
    ]


class HiringRequest(BaseModel):
    role: str | None
    location: str | None
    country: str | None
    seniority: str | None
    work_arrangement: str | None
    currency: str | None
    questions: list[str] | None = Field(default_factory=list, max_length=3)

    @field_validator("country", mode="before")
    @classmethod
    def clean_country(cls, value: object) -> str | None:
        return normalize_country(value)

    @field_validator("questions", mode="before")
    @classmethod
    def clean_questions(cls, value: object) -> list[str]:
        return clean_texts(value)[:3]


class TitleOptions(BaseModel):
    alternatives: list[str] | None = Field(default_factory=list, max_length=3)

    @field_validator("alternatives", mode="before")
    @classmethod
    def clean_alternatives(cls, value: object) -> list[str]:
        return clean_texts(value)[:3]


class SearchPlan(BaseModel):
    titles: list[str]
    location: str
    country: str = Field(pattern=r"^[a-z]{2}$")
    days_back: int = 30
    target: int = 30


class PlanEdit(BaseModel):
    titles: list[str] | None = Field(default=None, min_length=1, max_length=4)
    location: str | None = Field(default=None, min_length=2)
    days_back: int | None = Field(default=None, ge=1, le=90)
    target: int | None = Field(default=None, ge=5, le=500)

    @field_validator("titles", mode="before")
    @classmethod
    def clean_titles(cls, value: object) -> list[str] | None:
        if value is None:
            return None
        return list(dict.fromkeys(clean_texts(value)))

    @field_validator("location", mode="before")
    @classmethod
    def clean_location(cls, value: object) -> str | None:
        return str(value).strip() if value is not None else None


class Preferences(BaseModel):
    currency: str | None = None
    work_arrangement: str | None = None
    days_back: int | None = None
    target: int | None = None
    recent_searches: list[str] = Field(default_factory=list)


class JobPosting(BaseModel):
    source_id: str = Field(min_length=1)
    url: str
    title: str = Field(min_length=1)
    employer: str | None
    location: str
    created: str | None
    description: str
    salary_min: float | None
    salary_max: float | None
    salary_is_predicted: bool | None


class PostingFacts(BaseModel):
    source_id: str
    skills: list[str] | None = Field(default_factory=list)

    @field_validator("skills", mode="before")
    @classmethod
    def clean_skills(cls, value: object) -> list[str]:
        return clean_texts(value)


class PostingFactsBatch(BaseModel):
    postings: list[PostingFacts]


class NameCount(BaseModel):
    name: str
    count: int
    source_ids: list[str]


class PayStats(BaseModel):
    currency: str
    median: float
    p25: float
    p75: float
    source_ids: list[str]


class MarketAnalysis(BaseModel):
    search_date: str
    posting_count: int
    target: int
    recent_count: int
    top_employers: list[NameCount]
    pay: PayStats | None
    top_skills: list[NameCount]
    unextracted_ids: list[str]


class HiringOutlook(BaseModel):
    rating: Literal["Favourable", "Competitive", "Hard to fill"]
    reason: str

    @field_validator("rating", mode="before")
    @classmethod
    def clean_rating(cls, value: object) -> str:
        text = str(value or "").strip().lower()
        if text in {"favourable", "favorable"}:
            return "Favourable"
        if text == "competitive":
            return "Competitive"
        if text == "hard to fill":
            return "Hard to fill"
        return str(value)


class BriefDraft(BaseModel):
    summary: str
    job_title: str
    outlook: HiringOutlook


class Insight(BaseModel):
    finding: str
    posting_count: int
    confidence: Literal["Low", "Medium", "High"]
    source_ids: list[str]


class Recommendation(BaseModel):
    job_title: str
    salary_band: str | None
    top_skills: list[str]


class MarketBrief(BaseModel):
    role: str
    location: str
    summary: str
    insights: list[Insight]
    recommendation: Recommendation
    outlook: HiringOutlook
    run_notes: list[str]
    analysis: MarketAnalysis
    sources: dict[str, str]

    @model_validator(mode="after")
    def check_evidence(self) -> "MarketBrief":
        for insight in self.insights:
            if insight.posting_count != len(insight.source_ids):
                raise ValueError(f"Count does not match evidence: {insight.finding}")
            if not set(insight.source_ids) <= self.sources.keys():
                raise ValueError(f"Unknown evidence ID in: {insight.finding}")
        return self


class BatchTask(TypedDict):
    batch: list[JobPosting]


class AgentState(TypedDict, total=False):
    original_request: str
    review_plan: bool
    hiring_request: HiringRequest
    questions: list[str]
    clarifications: list[dict[str, str]]
    search_plan: SearchPlan
    plan_edits: list[str]
    reviewed_plan: SearchPlan
    broaden_count: int
    postings: list[JobPosting]
    # A reducer, because parallel Send workers all write here.
    posting_facts: Annotated[list[PostingFacts], operator.add]
    run_notes: list[str]
    search_failed: bool
    stop_reason: str
    analysis: MarketAnalysis
    brief: MarketBrief
