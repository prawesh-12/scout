from langchain_core.tools import ToolException

from scout.adzuna import search_jobs
from scout.matching import merge_postings
from scout.prompts import SEARCH_PROMPT
from scout.providers import Models, with_tool
from scout.schemas import AgentState

MAX_BROADENINGS = 2


def broaden_search(state: AgentState) -> AgentState:
    count = state["broaden_count"] + 1
    plan = state["search_plan"]
    if count == MAX_BROADENINGS:
        plan = plan.model_copy(update={"days_back": min(plan.days_back * 2, 90)})
    return {"broaden_count": count, "search_plan": plan}


def choose_search(state: AgentState, models: Models) -> dict:
    plan = state["search_plan"]
    titles = [plan.titles[0]]
    if state["broaden_count"] and len(plan.titles) > 1:
        titles = plan.titles[1:]
    filters = {
        "location": plan.location,
        "country": plan.country,
        "days_back": plan.days_back,
    }
    prompt = SEARCH_PROMPT.format(
        titles=titles, request=state["hiring_request"].model_dump_json(), **filters
    )
    message = with_tool(models, search_jobs).invoke(prompt)
    if len(message.tool_calls) != 1 or message.tool_calls[0]["name"] != "search_jobs":
        raise ToolException("Expected one search_jobs call.")
    title = message.tool_calls[0]["args"].get("title")
    return {
        "title": title if title in titles else titles[0],
        "max_results": plan.target,
        **filters,
    }


def collect_postings(state: AgentState, models: Models) -> AgentState:
    plan = state["search_plan"]
    previous = state.get("postings", [])
    try:
        args = choose_search(state, models)
        incoming = search_jobs.invoke(args)
    except ToolException as error:
        notes = state.get("run_notes", [])
        if previous:
            note = f"Search stopped early: {error} Continuing with {len(previous)} matches."
            return {"search_failed": True, "run_notes": [*notes, note]}
        if state["broaden_count"] < MAX_BROADENINGS:
            # No matches yet, so try the wider search instead of giving up.
            return {
                "run_notes": [*notes, f"Search failed: {error} Trying a wider search."]
            }
        return {"stop_reason": str(error)}
    matches = merge_postings(previous, incoming, plan)
    excluded = len(incoming) - (len(matches) - len(previous))
    note = (
        f"{args['title']} in {plan.location}, {plan.days_back} days: "
        f"{len(incoming)} readable, {excluded} excluded, {len(matches)} unique in total."
    )
    return {"postings": matches, "run_notes": [*state.get("run_notes", []), note]}
