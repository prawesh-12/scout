from functools import partial

from langchain_core.language_models import BaseChatModel
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.graph import END, START, StateGraph

from scout.jobs import MAX_BROADENINGS, broaden_search, collect_postings
from scout.request import ask_questions, plan_search, read_request
from scout.schemas import AgentState, HiringRequest, JobPosting, SearchPlan


def route_after_intake(state: AgentState) -> str:
    if state.get("stop_reason"):
        return END
    return "ask_questions" if state["questions"] else "plan_search"


def route_after_search(state: AgentState) -> str:
    if (
        state.get("stop_reason")
        or len(state["postings"]) >= state["search_plan"].target
    ):
        return END
    if state["broaden_count"] < MAX_BROADENINGS:
        return "broaden_search"
    return END


def build_graph(model: BaseChatModel):
    graph = StateGraph(AgentState)
    graph.add_node("read_request", partial(read_request, model=model))
    graph.add_node("ask_questions", ask_questions)
    graph.add_node("plan_search", partial(plan_search, model=model))
    graph.add_node("collect_postings", partial(collect_postings, model=model))
    graph.add_node("broaden_search", broaden_search)

    graph.add_edge(START, "read_request")
    graph.add_conditional_edges(
        "read_request", route_after_intake, ["ask_questions", "plan_search", END]
    )
    graph.add_edge("ask_questions", "read_request")
    graph.add_edge("plan_search", "collect_postings")
    graph.add_conditional_edges(
        "collect_postings", route_after_search, ["broaden_search", END]
    )
    graph.add_edge("broaden_search", "collect_postings")
    serializer = JsonPlusSerializer(
        allowed_msgpack_modules=[HiringRequest, SearchPlan, JobPosting]
    )
    return graph.compile(checkpointer=InMemorySaver(serde=serializer))
