from langchain_core.exceptions import OutputParserException
from langchain_core.language_models import BaseChatModel
from langgraph.types import interrupt

from scout.adzuna import ADZUNA_COUNTRIES
from scout.prompts import INTAKE_PROMPT, TITLE_PROMPT
from scout.providers import structured
from scout.schemas import AgentState, HiringRequest, SearchPlan, TitleOptions

MAX_CLARIFICATION_ROUNDS = 2
# Job titles too broad to search on their own, such as "Engineer".
BROAD_ROLES = {"engineer", "developer", "manager", "analyst", "consultant", "designer"}


def clarification_questions(request: HiringRequest) -> list[str]:
    if request.questions:
        return request.questions
    if not request.role:
        return ["Which job title should I search for?"]
    if request.role.strip().casefold() in BROAD_ROLES:
        return [
            f"What kind of {request.role.strip().lower()} are you hiring, for example which field?"
        ]
    if not request.location or not request.country:
        return ["Which city or region and country should I search?"]
    return []


def read_request(state: AgentState, model: BaseChatModel) -> AgentState:
    history = state.get("clarifications", [])
    details = f"Request: {state['original_request']}\nPrior answers: {history}"
    messages = [("system", INTAKE_PROMPT), ("human", details)]
    request = structured(model, HiringRequest).invoke(messages)
    if request is None:
        raise OutputParserException("No hiring request returned")

    if request.country and request.country not in ADZUNA_COUNTRIES:
        countries = ", ".join(sorted(ADZUNA_COUNTRIES.values()))
        return {
            "stop_reason": f"Adzuna has no job data for {request.location}. Try a city in {countries}."
        }

    questions = clarification_questions(request)
    if questions and len(history) >= MAX_CLARIFICATION_ROUNDS:
        return {
            "stop_reason": "I still need a specific role and location. Try a new request."
        }
    if history:
        questions = questions[:1]
    return {"hiring_request": request, "questions": questions}


def ask_questions(state: AgentState) -> AgentState:
    answers = interrupt(state["questions"])
    return {"clarifications": [*state.get("clarifications", []), answers]}


def plan_search(state: AgentState, model: BaseChatModel) -> AgentState:
    request = state["hiring_request"]
    messages = [("system", TITLE_PROMPT), ("human", request.model_dump_json())]
    options = structured(model, TitleOptions).invoke(messages)
    if options is None:
        raise OutputParserException("No search options returned")

    titles = [request.role]
    for title in options.alternatives:
        title = title.strip()
        if title and title.casefold() not in {item.casefold() for item in titles}:
            titles.append(title)
    plan = SearchPlan(titles=titles, location=request.location, country=request.country)
    return {"search_plan": plan}
