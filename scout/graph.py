from functools import partial

from langchain_core.language_models import BaseChatModel
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.graph import END, START, StateGraph

from scout.analysis import analyse_postings
from scout.brief import build_brief
from scout.jobs import MAX_BROADENINGS, broaden_search, collect_postings
from scout.request import ask_questions, plan_search, read_request
from scout.schemas import (
    AgentState,
    HiringOutlook,
    HiringRequest,
    Insight,
    JobPosting,
    MarketAnalysis,
    MarketBrief,
    NameCount,
    PayStats,
    Recommendation,
    SearchPlan,
)

# Types the checkpointer may rebuild when it restores a saved run
CHECKPOINT_TYPES = [
    HiringRequest,
    SearchPlan,
    JobPosting,
    NameCount,
    PayStats,
    MarketAnalysis,
    HiringOutlook,
    Insight,
    Recommendation,
    MarketBrief,
]


def route_after_intake(state: AgentState) -> str:
    if state.get("stop_reason"):
        return END
    return "ask_questions" if state["questions"] else "plan_search"


def route_after_search(state: AgentState) -> str:
    postings = state.get("postings", [])
    if state.get("stop_reason"):
        return END
    if len(postings) >= state["search_plan"].target or state.get("search_failed"):
        return "analyse_postings"
    if state["broaden_count"] < MAX_BROADENINGS:
        return "broaden_search"
    # Retries used up: analyse what we have, or stop if there is nothing to analyse
    return "analyse_postings" if postings else END


def build_graph(model: BaseChatModel):
    graph = StateGraph(AgentState)
    graph.add_node("read_request", partial(read_request, model=model))
    graph.add_node("ask_questions", ask_questions)
    graph.add_node("plan_search", partial(plan_search, model=model))
    graph.add_node("collect_postings", partial(collect_postings, model=model))
    graph.add_node("broaden_search", broaden_search)
    graph.add_node("analyse_postings", partial(analyse_postings, model=model))
    graph.add_node("build_brief", partial(build_brief, model=model))

    graph.add_edge(START, "read_request")
    graph.add_conditional_edges(
        "read_request", route_after_intake, ["ask_questions", "plan_search", END]
    )
    graph.add_edge("ask_questions", "read_request")
    graph.add_edge("plan_search", "collect_postings")
    graph.add_conditional_edges(
        "collect_postings",
        route_after_search,
        ["broaden_search", "analyse_postings", END],
    )
    graph.add_edge("broaden_search", "collect_postings")
    graph.add_edge("analyse_postings", "build_brief")
    graph.add_edge("build_brief", END)
    serializer = JsonPlusSerializer(allowed_msgpack_modules=CHECKPOINT_TYPES)
    return graph.compile(checkpointer=InMemorySaver(serde=serializer))
