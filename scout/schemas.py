import re
from typing import Literal, TypedDict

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
        if value is None:
            return []
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()][:3]
        return []


class TitleOptions(BaseModel):
    alternatives: list[str] | None = Field(default_factory=list, max_length=3)

    @field_validator("alternatives", mode="before")
    @classmethod
    def clean_alternatives(cls, value: object) -> list[str]:
        if value is None:
            return []
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()][:3]
        return []


class SearchPlan(BaseModel):
    titles: list[str]
    location: str
    country: str = Field(pattern=r"^[a-z]{2}$")
    days_back: int = 30
    target: int = 30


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
    pay_period: Literal["year", "month", "hour"]

    @field_validator("skills", mode="before")
    @classmethod
    def clean_skills(cls, value: object) -> list[str]:
        if value is None:
            return []
        if isinstance(value, list):
            return [str(item).strip() for item in value if item is not None and str(item).strip()]
        return []

    @field_validator("pay_period", mode="before")
    @classmethod
    def clean_pay_period(cls, value: object) -> str:
        text = str(value or "year").strip().lower()
        if text in {"hour", "hourly", "hr"}:
            return "hour"
        if text in {"month", "monthly", "mo"}:
            return "month"
        return "year"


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


class AgentState(TypedDict, total=False):
    original_request: str
    hiring_request: HiringRequest
    questions: list[str]
    clarifications: list[dict[str, str]]
    search_plan: SearchPlan
    broaden_count: int
    postings: list[JobPosting]
    run_notes: list[str]
    search_failed: bool
    stop_reason: str
    analysis: MarketAnalysis
    brief: MarketBrief
