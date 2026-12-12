from langchain_core.language_models import BaseChatModel
from langchain_core.tools import ToolException

from scout.adzuna import search_jobs
from scout.matching import merge_postings
from scout.prompts import SEARCH_PROMPT
from scout.schemas import AgentState

MAX_BROADENINGS = 2


def broaden_search(state: AgentState) -> AgentState:
    count = state["broaden_count"] + 1
    plan = state["search_plan"]
    if count == MAX_BROADENINGS:
        plan = plan.model_copy(update={"days_back": 60})
    return {"broaden_count": count, "search_plan": plan}


def choose_search(state: AgentState, model: BaseChatModel) -> dict:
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
    message = model.bind_tools([search_jobs], tool_choice="search_jobs").invoke(prompt)
    if len(message.tool_calls) != 1 or message.tool_calls[0]["name"] != "search_jobs":
        raise ToolException("Expected one search_jobs call.")
    args = message.tool_calls[0]["args"]
    allowed = [{"title": title, **filters} for title in titles]
    if args not in allowed:
        raise ToolException("The model requested a search outside the plan.")
    return args


def collect_postings(state: AgentState, model: BaseChatModel) -> AgentState:
    plan = state["search_plan"]
    previous = state.get("postings", [])
    try:
        args = choose_search(state, model)
        incoming = search_jobs.invoke(args)
    except ToolException as error:
        if not previous:
            return {"stop_reason": str(error)}
        # Keep earlier matches instead of losing the whole run to one failed call
        note = f"Search stopped early: {error} Continuing with {len(previous)} matches."
        return {"search_failed": True, "run_notes": [*state.get("run_notes", []), note]}
    matches = merge_postings(previous, incoming, plan)
    excluded = len(incoming) - (len(matches) - len(previous))
    note = (
        f"{args['title']} in {plan.location}, {plan.days_back} days: "
        f"{len(incoming)} readable, {excluded} excluded, {len(matches)} unique in total."
    )
    return {"postings": matches, "run_notes": [*state.get("run_notes", []), note]}
