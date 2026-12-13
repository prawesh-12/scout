from functools import partial

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.graph import END, START, StateGraph
from langgraph.store.base import BaseStore
from langgraph.store.memory import InMemoryStore

from scout.analysis import analyse_postings, dispatch_batches, extract_skills
from scout.brief import build_brief
from scout.jobs import MAX_BROADENINGS, broaden_search, collect_postings
from scout.memory import remember
from scout.providers import Models
from scout.request import ask_questions, plan_search, read_request, review_plan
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
    PostingFacts,
    Recommendation,
    SearchPlan,
)

CHECKPOINT_TYPES = [
    HiringRequest,
    SearchPlan,
    JobPosting,
    PostingFacts,
    NameCount,
    PayStats,
    MarketAnalysis,
    HiringOutlook,
    Insight,
    Recommendation,
    MarketBrief,
]
MAX_PARALLEL_BATCHES = 4  # Stays inside provider rate limits.


def route_after_intake(state: AgentState) -> str:
    if state.get("stop_reason"):
        return END
    return "ask_questions" if state["questions"] else "plan_search"


def route_after_plan(state: AgentState) -> str:
    return "review_plan" if state.get("review_plan") else "collect_postings"


def route_after_search(state: AgentState) -> str | list:
    postings = state.get("postings", [])
    if state.get("stop_reason"):
        return END
    if len(postings) >= state["search_plan"].target or state.get("search_failed"):
        return dispatch_batches(state)
    if state["broaden_count"] < MAX_BROADENINGS:
        return "broaden_search"
    return dispatch_batches(state) if postings else END


def new_checkpointer() -> InMemorySaver:
    return InMemorySaver(
        serde=JsonPlusSerializer(allowed_msgpack_modules=CHECKPOINT_TYPES)
    )


def run_config(thread_id: str, user_id: str = "local") -> dict:
    return {
        "configurable": {"thread_id": thread_id, "user_id": user_id},
        "max_concurrency": MAX_PARALLEL_BATCHES,
    }


def build_graph(
    models: Models,
    checkpointer: InMemorySaver | None = None,
    store: BaseStore | None = None,
):
    graph = StateGraph(AgentState)
    graph.add_node("read_request", partial(read_request, models=models))
    graph.add_node("ask_questions", ask_questions)
    graph.add_node("plan_search", partial(plan_search, models=models))
    graph.add_node("review_plan", review_plan)
    graph.add_node("collect_postings", partial(collect_postings, models=models))
    graph.add_node("broaden_search", broaden_search)
    graph.add_node("extract_skills", partial(extract_skills, models=models))
    graph.add_node("analyse_postings", analyse_postings)
    graph.add_node("build_brief", partial(build_brief, models=models))
    graph.add_node("remember", remember)

    graph.add_edge(START, "read_request")
    graph.add_conditional_edges(
        "read_request", route_after_intake, ["ask_questions", "plan_search", END]
    )
    graph.add_edge("ask_questions", "read_request")
    graph.add_conditional_edges(
        "plan_search", route_after_plan, ["review_plan", "collect_postings"]
    )
    graph.add_edge("review_plan", "collect_postings")
    graph.add_conditional_edges(
        "collect_postings",
        route_after_search,
        ["broaden_search", "extract_skills", END],
    )
    graph.add_edge("broaden_search", "collect_postings")
    graph.add_edge("extract_skills", "analyse_postings")
    graph.add_edge("analyse_postings", "build_brief")
    graph.add_edge("build_brief", "remember")
    graph.add_edge("remember", END)
    return graph.compile(
        checkpointer=checkpointer or new_checkpointer(),
        store=store or InMemoryStore(),
    )
