from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langgraph.types import interrupt

from scout.schemas import AgentState, HiringRequest, SearchPlan, TitleOptions


def read_request(state: AgentState, model: BaseChatModel) -> AgentState:
    prompt = """Extract the hiring request using the recruiter's latest answers.
    Use the city or region for location and a lowercase two-letter country code.
    Ask 1-3 short questions only if the role or geography is ambiguous.
    For a broad job family, ask for the discipline. For a region without a
    clear scope, ask whether to search the whole region or a particular city.
    A specific role and city need no questions. Respect prior answers.
    Leave unspecified optional preferences null. Never invent a role or city."""
    history = state.get("clarifications", [])
    details = f"Request: {state['original_request']}\nPrior answers: {history}"
    request = model.with_structured_output(HiringRequest).invoke(
        [("system", prompt), ("human", details)]
    )
    if request is None:
        raise OutputParserException("No hiring request returned")
    questions = request.questions.copy()
    if not questions and not request.role:
        questions.append("Which job title should I search for?")
    if not questions and (not request.location or not request.country):
        questions.append("Which city or region and country should I search?")
    if questions and len(history) >= 2:
        return {
            "stop_reason": "I still need a specific role and location. Try a new request."
        }
    return {
        "hiring_request": request,
        "questions": questions[:1] if history else questions,
    }


def ask_questions(state: AgentState) -> AgentState:
    answers = interrupt(state["questions"])
    return {"clarifications": [*state.get("clarifications", []), answers]}


def plan_search(state: AgentState, model: BaseChatModel) -> AgentState:
    request = state["hiring_request"]
    prompt = "Suggest 1-3 equivalent titles, distinct from the original. Keep the same discipline, level and work arrangement."
    options = model.with_structured_output(TitleOptions).invoke(
        [("system", prompt), ("human", request.model_dump_json())]
    )
    if options is None:
        raise OutputParserException("No search options returned")
    titles = [request.role]
    for title in options.alternatives:
        title = title.strip()
        if title and title.casefold() not in {item.casefold() for item in titles}:
            titles.append(title)
    plan = SearchPlan(titles=titles, location=request.location, country=request.country)
    return {"search_plan": plan}
