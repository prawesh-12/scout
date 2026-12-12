import re

from langchain_core.language_models import BaseChatModel
from langchain_core.tools import ToolException

from scout.adzuna import search_jobs
from scout.schemas import AgentState, JobPosting, SearchPlan

MAX_BROADENINGS = 2


def words(text: str) -> set[str]:
    return set(
        re.findall(r"[\w+#]+", text.casefold().replace("bengaluru", "bangalore"))
    )


def merge_postings(
    previous: list[JobPosting], incoming: list[JobPosting], plan: SearchPlan
) -> list[JobPosting]:
    postings = previous.copy()
    ids = {job.source_id for job in previous if job.source_id}
    urls = {job.url.split("?")[0] for job in previous if job.url}
    location = words(plan.location.split(",")[0])
    titles = [words(title) for title in plan.titles]
    for job in incoming:
        url = job.url.split("?")[0]
        if not (job.source_id or url) or job.source_id in ids or url in urls:
            continue
        if not location <= words(job.location):
            continue
        if not any(title and title <= words(job.title) for title in titles):
            continue
        if job.source_id:
            ids.add(job.source_id)
        if url:
            urls.add(url)
        postings.append(job)
    return postings


def broaden_search(state: AgentState) -> AgentState:
    count = state["broaden_count"] + 1
    plan = state["search_plan"]
    if count == MAX_BROADENINGS:
        plan = plan.model_copy(update={"days_back": 60})
    return {"broaden_count": count, "search_plan": plan}


def collect_postings(state: AgentState, model: BaseChatModel) -> AgentState:
    plan = state["search_plan"]
    previous = state.get("postings", [])
    titles = plan.titles[:1]
    if state["broaden_count"] and len(plan.titles) > 1:
        titles = plan.titles[1:]
    prompt = (
        f"Call search_jobs once. Pick one title from {titles!r}. "
        f"Use location={plan.location!r}, country={plan.country!r}, days_back={plan.days_back}. "
        f"Respect the request: {state['hiring_request'].model_dump_json()}"
    )
    message = model.bind_tools([search_jobs], tool_choice="search_jobs").invoke(prompt)
    if len(message.tool_calls) != 1 or message.tool_calls[0]["name"] != "search_jobs":
        return {"stop_reason": "Expected one search_jobs call."}
    args = message.tool_calls[0]["args"]
    allowed = [
        {
            "title": title,
            "location": plan.location,
            "country": plan.country,
            "days_back": plan.days_back,
        }
        for title in titles
    ]
    if args not in allowed:
        return {"stop_reason": "The model requested a search outside the plan."}
    try:
        incoming = search_jobs.invoke(args)
    except ToolException as error:
        return {"stop_reason": str(error)}
    matches = merge_postings(previous, incoming, plan)
    excluded = len(incoming) - (len(matches) - len(previous))
    note = (
        f"{args['title']} in {plan.location}, {plan.days_back} days: "
        f"{len(incoming)} readable, {excluded} excluded, {len(matches)} unique in total."
    )
    return {"postings": matches, "run_notes": [*state.get("run_notes", []), note]}
