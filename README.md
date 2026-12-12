# Talent Market Scout

Enter a role and location in the terminal. The agent asks questions if needed, searches Adzuna and prints matching jobs with source links. The current version ends after collection. Market analysis and report generation are planned.

## Setup

Use Python 3.12. From the project root, run these commands on Linux or macOS.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
```

Add your Adzuna app ID and key to `.env`. Set the provider and its corresponding key. The other provider's key can stay empty.

| Provider | LLM_PROVIDER | Key | Model setting |
| --- | --- | --- | --- |
| Groq | groq | GROQ_API_KEY | GROQ_MODEL |
| Claude | anthropic | ANTHROPIC_API_KEY | ANTHROPIC_MODEL |

Use a model available to your account that supports tool calls. Run `.venv/bin/python main.py`. Live requests use your providers’ quotas. Keep credentials in the ignored `.env` file.

## Follow a request

1. `main.py` starts a new thread and uses `scout/providers.py` to select Groq or Claude. `scout/graph.py` connects the steps. `scout/schemas.py` defines the data passed between them.
2. `scout/request.py` reads the request. The model instructions for intake, title suggestions and search live in `scout/prompts.py`. Try “Data Analyst, Bangalore” for a direct search. Try “Engineer, Texas” and specify a discipline and city when asked. The graph saves progress in memory. The terminal resumes it on the same thread. Closing the process loses that progress.
3. `scout/jobs.py` asks the model to call the search tool. It checks the arguments against the plan before `scout/adzuna.py` requests up to 50 listings. `scout/matching.py` checks title and location words and merges matches by ID or URL.
4. The search stops at 30 unique matches or after two broader searches. The first retry uses a related title, the second expands the window from 30 to 60 days. A temporary API failure gets one retry of the same request. If a later request fails, earlier matches remain available.

The results are a sample. Each round reads only the first page. Word matching can miss synonyms and location aliases. Seniority and work arrangements are passed to the model but are not independently verified against each job description.

## Offline checks

Run `.venv/bin/python -m pytest -q` without API keys. The tests run the graph with simulated model replies and HTTP responses. They cannot verify live model behaviour or API coverage.
