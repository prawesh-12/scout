import json
from collections import Counter

from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel

from scout.insights import build_insights, salary_band
from scout.prompts import BRIEF_PROMPT
from scout.providers import structured
from scout.schemas import AgentState, BriefDraft, MarketBrief, Recommendation

ASSUMPTIONS = [
    "Pay is the advertised amount in the search country's currency.",
    "A salary range counts as its midpoint.",
    "Hourly pay is annualised at 40 hours x 52 weeks, monthly pay x 12.",
    "Adzuna's estimated salaries are excluded from pay figures.",
    "Recent means posted in the last 7 days.",
    "Postings measure employer demand, not candidate supply.",
]
EVIDENCE_FIELDS = {
    "top_employers": {"__all__": {"source_ids"}},
    "top_skills": {"__all__": {"source_ids"}},
    "pay": {"source_ids"},
    "unextracted_ids": True,
}


def build_run_notes(state: AgentState, shortfall: bool) -> list[str]:
    analysis = state["analysis"]
    notes = [
        f"Asked: {question} Answer: {answer}"
        for answers in state.get("clarifications", [])
        for question, answer in answers.items()
    ]
    notes += state.get("run_notes", [])
    notes.append(
        f"Analysed {analysis.posting_count} unique postings "
        f"on {analysis.search_date}. Target was {analysis.target}."
    )
    if shortfall:
        notes.append(
            "The search ended below the target, "
            "so every confidence tag is one level lower."
        )
    if analysis.unextracted_ids:
        notes.append(
            f"Skills missing for {len(analysis.unextracted_ids)} postings "
            "the model did not return."
        )
    if not analysis.pay:
        notes.append("No posting advertised pay, so no salary band is recommended.")
    requested = state["hiring_request"].currency
    if analysis.pay and requested and requested.upper() != analysis.pay.currency:
        notes.append(
            f"Pay is shown in {analysis.pay.currency}, not converted to {requested}."
        )
    return notes + ASSUMPTIONS


def build_brief(state: AgentState, model: BaseChatModel) -> AgentState:
    analysis = state["analysis"]
    request = state["hiring_request"]
    postings = state["postings"]
    shortfall = analysis.posting_count < analysis.target

    observed = [title for title, _ in Counter(j.title for j in postings).most_common(5)]
    title_options = list(dict.fromkeys(state["search_plan"].titles + observed))
    details = {
        "role": request.role,
        "location": request.location,
        "measured": analysis.model_dump(exclude=EVIDENCE_FIELDS),
        "postings_with_advertised_pay": len(analysis.pay.source_ids)
        if analysis.pay
        else 0,
        "title_options": title_options,
        "search_fell_short": shortfall,
    }
    messages = [("system", BRIEF_PROMPT), ("human", json.dumps(details))]
    draft = structured(model, BriefDraft).invoke(messages)
    if draft is None:
        raise OutputParserException("No brief returned")

    title = draft.job_title
    if title.casefold() not in {option.casefold() for option in title_options}:
        title = request.role  # The model must not invent a title

    brief = MarketBrief(
        role=request.role,
        location=request.location,
        summary=draft.summary,
        insights=build_insights(analysis, [j.source_id for j in postings], shortfall),
        recommendation=Recommendation(
            job_title=title,
            salary_band=salary_band(analysis),
            top_skills=[skill.name for skill in analysis.top_skills],
        ),
        outlook=draft.outlook,
        run_notes=build_run_notes(state, shortfall),
        analysis=analysis,
        sources={job.source_id: job.url for job in postings},
    )
    return {"brief": brief}
