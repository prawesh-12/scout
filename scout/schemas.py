from typing import Literal, TypedDict

from pydantic import BaseModel, Field, model_validator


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
    skills: list[str]
    pay_period: Literal["year", "month", "hour"]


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
    undated_count: int
    top_employers: list[NameCount]
    pay: PayStats | None
    top_skills: list[NameCount]
    unextracted_ids: list[str]


class HiringOutlook(BaseModel):
    rating: Literal["Favourable", "Competitive", "Hard to fill"]
    reason: str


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
