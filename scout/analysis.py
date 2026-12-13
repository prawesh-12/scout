import json
from datetime import date

from langchain_core.exceptions import OutputParserException
from langgraph.types import Send
from pydantic import ValidationError

from scout.metrics import (
    annual_salary,
    calculate_pay,
    count_recent,
    count_skills,
    rank_groups,
)
from scout.prompts import FACTS_PROMPT
from scout.providers import Models, structured
from scout.schemas import (
    AgentState,
    BatchTask,
    MarketAnalysis,
    PayStats,
    PostingFactsBatch,
)

BATCH_SIZE = 20
CURRENCIES = {"in": "INR", "us": "USD", "gb": "GBP", "ca": "CAD", "au": "AUD"}


def dispatch_batches(state: AgentState) -> list[Send]:
    postings = state["postings"]
    return [
        Send("extract_skills", {"batch": postings[start : start + BATCH_SIZE]})
        for start in range(0, len(postings), BATCH_SIZE)
    ]


def extract_skills(task: BatchTask, models: Models) -> AgentState:
    batch = task["batch"]
    rows = [
        {"source_id": job.source_id, "title": job.title, "text": job.description}
        for job in batch
    ]
    try:
        result = structured(models, PostingFactsBatch).invoke(
            [("system", FACTS_PROMPT), ("human", json.dumps(rows))]
        )
    except (ValidationError, OutputParserException):
        result = None
    if result is None:
        return {"posting_facts": []}
    batch_ids = {job.source_id for job in batch}
    return {"posting_facts": [f for f in result.postings if f.source_id in batch_ids]}


def analyse_postings(state: AgentState) -> AgentState:
    postings = state["postings"]
    plan = state["search_plan"]
    facts = {item.source_id: item for item in state.get("posting_facts", [])}

    salaries = {}
    employers = {}
    for job in postings:
        amount = annual_salary(job)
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
    analysis = MarketAnalysis(
        search_date=today.isoformat(),
        posting_count=len(postings),
        target=plan.target,
        recent_count=count_recent(postings, today),
        top_employers=rank_groups(employers),
        pay=pay,
        top_skills=count_skills(list(facts.values())),
        unextracted_ids=[
            job.source_id for job in postings if job.source_id not in facts
        ],
    )
    return {"analysis": analysis}
