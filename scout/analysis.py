import json
from datetime import date

from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel

from scout.metrics import (
    annual_salary,
    calculate_pay,
    count_recent,
    count_skills,
    rank_groups,
)
from scout.prompts import FACTS_PROMPT
from scout.schemas import (
    AgentState,
    JobPosting,
    MarketAnalysis,
    PayStats,
    PostingFacts,
    PostingFactsBatch,
)

BATCH_SIZE = 40  # Keeps each request well inside small context and rate limits
DESCRIPTION_CHARS = 600
CURRENCIES = {"in": "INR", "us": "USD", "gb": "GBP", "ca": "CAD", "au": "AUD"}


def extract_posting_facts(
    postings: list[JobPosting], model: BaseChatModel
) -> dict[str, PostingFacts]:
    extractor = model.with_structured_output(PostingFactsBatch)
    facts = {}
    for start in range(0, len(postings), BATCH_SIZE):
        batch = postings[start : start + BATCH_SIZE]
        rows = [
            {
                "source_id": job.source_id,
                "title": job.title,
                "text": job.description[:DESCRIPTION_CHARS],
            }
            for job in batch
        ]
        result = extractor.invoke(
            [("system", FACTS_PROMPT), ("human", json.dumps(rows))]
        )
        if result is None:
            raise OutputParserException("No posting facts returned")
        batch_ids = {job.source_id for job in batch}
        for item in result.postings:
            if item.source_id in batch_ids:  # Ignore IDs the model invented
                facts[item.source_id] = item
    return facts


def analyse_postings(state: AgentState, model: BaseChatModel) -> AgentState:
    postings = state["postings"]
    plan = state["search_plan"]
    facts = extract_posting_facts(postings, model)

    salaries = {}
    employers = {}
    for job in postings:
        period = facts[job.source_id].pay_period if job.source_id in facts else "year"
        amount = annual_salary(job, period)
        if amount is not None:
            salaries[job.source_id] = amount
        if job.employer:
            employers.setdefault(job.employer, []).append(job.source_id)

    pay = None
    if salaries:
        p25, median, p75 = calculate_pay(list(salaries.values()))
        currency = CURRENCIES.get(
            plan.country, f"{plan.country.upper()} local currency"
        )
        pay = PayStats(
            currency=currency,
            median=median,
            p25=p25,
            p75=p75,
            source_ids=list(salaries),
        )

    today = date.today()
    recent, undated = count_recent(postings, today)
    analysis = MarketAnalysis(
        search_date=today.isoformat(),
        posting_count=len(postings),
        target=plan.target,
        recent_count=recent,
        undated_count=undated,
        top_employers=rank_groups(employers),
        pay=pay,
        top_skills=count_skills(list(facts.values())),
        unextracted_ids=[
            job.source_id for job in postings if job.source_id not in facts
        ],
    )
    return {"analysis": analysis}
