import httpx
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult

from scout.graph import build_graph
from scout.providers import create_model


def intake(role="Data Analyst", location="Bangalore", country="in", questions=None):
    return "HiringRequest", {
        "role": role,
        "location": location,
        "country": country,
        "questions": questions or [],
        "seniority": None,
        "work_arrangement": None,
        "currency": None,
    }


def search(title="Data Analyst", location="Bangalore", country="in", days=30):
    return "search_jobs", {
        "title": title,
        "location": location,
        "country": country,
        "days_back": days,
    }


def offline_graph(monkeypatch, replies, pages=(), provider="groq"):
    monkeypatch.setenv("LLM_PROVIDER", provider)
    for key in ("GROQ_API_KEY", "ANTHROPIC_API_KEY", "ADZUNA_APP_ID", "ADZUNA_APP_KEY"):
        monkeypatch.setenv(key, "offline")
    model = create_model()
    responses = iter(replies)
    searches = []

    def generate(self, messages, **kwargs):
        name, args = next(responses)
        message = AIMessage(
            content=[{"type": "tool_use", "id": "call", "name": name, "input": args}],
            tool_calls=[{"id": "call", "name": name, "args": args}],
        )
        return ChatResult(generations=[ChatGeneration(message=message)])

    def fetch(url, params, timeout):
        ids = pages[len(searches)]
        searches.append(params)
        if ids is None:
            return httpx.Response(403)
        rows = [
            {
                "id": str(i),
                "title": params["what"],
                "location": {"display_name": params["where"]},
                "redirect_url": f"https://example.com/jobs/{i}",
            }
            for i in ids
        ]
        return httpx.Response(200, json={"results": rows})

    monkeypatch.setattr(type(model), "_generate", generate)
    monkeypatch.setattr(httpx, "get", fetch)
    return build_graph(model), searches
