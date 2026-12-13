"""Recruiter preferences kept in a LangGraph Store, keyed by user, across runs."""

import os
import sqlite3
from pathlib import Path

from langchain_core.runnables import RunnableConfig
from langgraph.store.base import BaseStore
from langgraph.store.memory import InMemoryStore
from langgraph.store.sqlite import SqliteStore

from scout.schemas import AgentState, HiringRequest, Preferences, SearchPlan

PREFERENCES_KEY = "preferences"
MAX_RECENT_SEARCHES = 5
DEFAULT_MEMORY_PATH = ".scout/memory.sqlite"


def new_store() -> BaseStore:
    path = os.getenv("SCOUT_MEMORY") or DEFAULT_MEMORY_PATH
    if path == "memory":
        return InMemoryStore()
    if path != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
    store = SqliteStore(conn)
    store.setup()
    return store


def user_id(config: RunnableConfig) -> str:
    return config.get("configurable", {}).get("user_id") or "local"


def namespace(user: str) -> tuple[str, ...]:
    return ("users", user)


def load_preferences(store: BaseStore, user: str) -> Preferences:
    item = store.get(namespace(user), PREFERENCES_KEY)
    return Preferences.model_validate(item.value) if item else Preferences()


def save_preferences(store: BaseStore, user: str, preferences: Preferences) -> None:
    store.put(namespace(user), PREFERENCES_KEY, preferences.model_dump())


def forget_preferences(store: BaseStore, user: str) -> None:
    store.delete(namespace(user), PREFERENCES_KEY)


def apply_preferences(
    request: HiringRequest, plan: SearchPlan, saved: Preferences
) -> tuple[HiringRequest, SearchPlan, list[str]]:
    request_update, plan_update, used = {}, {}, []
    if not request.currency and saved.currency:
        request_update["currency"] = saved.currency
        used.append(f"currency {saved.currency}")
    if not request.work_arrangement and saved.work_arrangement:
        request_update["work_arrangement"] = saved.work_arrangement
        used.append(f"work arrangement {saved.work_arrangement}")
    if saved.days_back:
        plan_update["days_back"] = saved.days_back
        used.append(f"{saved.days_back}-day window")
    if saved.target:
        plan_update["target"] = saved.target
        used.append(f"target of {saved.target} postings")
    return (
        request.model_copy(update=request_update),
        plan.model_copy(update=plan_update),
        used,
    )


def learn_from_run(saved: Preferences, state: AgentState) -> Preferences:
    """Keep what the recruiter stated or chose. Never store what the model guessed."""
    request = state["hiring_request"]
    update = {}
    if request.currency:
        update["currency"] = request.currency.upper()
    if request.work_arrangement:
        update["work_arrangement"] = request.work_arrangement
    if state.get("plan_edits"):
        for field in ("days_back", "target"):
            value = getattr(state["reviewed_plan"], field)
            default = SearchPlan.model_fields[field].default
            update[field] = value if value != default else None
    search = f"{request.role}, {request.location}"
    recent = [s for s in saved.recent_searches if s.casefold() != search.casefold()]
    update["recent_searches"] = [search, *recent][:MAX_RECENT_SEARCHES]
    return saved.model_copy(update=update)


def remember(state: AgentState, config: RunnableConfig, store: BaseStore) -> AgentState:
    user = user_id(config)
    save_preferences(store, user, learn_from_run(load_preferences(store, user), state))
    return {}
