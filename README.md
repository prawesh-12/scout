# Talent Market Scout Agent

A talent scout agent that turns a hiring request into a market brief built from real job postings: how many jobs are open, what they pay, which skills employers want and how hard the role will be to fill.

Enter a role and location in the terminal or on the web page. The agent asks questions if needed, searches Adzuna, analyses the matching postings and writes a market brief as JSON and Markdown.

![How a request moves through the graph](docs/graph.png)

## Tech stack

| Part | Tools |
| --- | --- |
| Agent | Python 3.12, LangGraph (graph, pause and resume, in-memory checkpointer), LangChain (tool calling, structured output) |
| Model | Groq `openai/gpt-oss-120b` by default, Gemini `gemini-3.5-flash-lite` or Claude |
| Jobs data | Adzuna jobs API, called with httpx |
| Data models | Pydantic |
| Server | FastAPI and Uvicorn |
| Web page | React 19, TypeScript, Vite, Tailwind CSS |
| Tests | pytest, with simulated model and API replies |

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
| Gemini | gemini | GEMINI_API_KEY | GEMINI_MODEL |
| Claude | anthropic | ANTHROPIC_API_KEY | ANTHROPIC_MODEL |

Use a model available to your account that supports tool calls. Run `.venv/bin/python main.py`. It saves `request.json`, `brief.json` and `brief.md` in `output/`. Pass a folder to save elsewhere, for example `.venv/bin/python main.py samples/clear-request`. Live requests use your providers’ quotas. Keep credentials in the ignored `.env` file.

## Web page

The React page uses the same graph through a small FastAPI server in `api.py`. Node 22 or later is needed to build it.

```bash
cd web && npm install && npm run build && cd ..
.venv/bin/uvicorn api:app --port 8000
```

Open http://localhost:8000. Pick a model under the message box (providers without a key show "No key"), enter a request, answer any questions, then read or download the brief. During development, run `npm run dev` in `web/` instead of building. Vite forwards `/api` requests to port 8000.

| Endpoint | What it does |
| --- | --- |
| `POST /api/runs` with `{"request": "..."}` | Starts a run on a new thread. Returns questions, a brief or a stop message |
| `POST /api/runs/{thread_id}/answers` with `{"answers": {...}}` | Resumes the paused run with `Command(resume=answers)` |

Paused runs live in server memory, so restarting the server loses them.

## Follow a request

1. `main.py` starts a new thread and uses `scout/providers.py` to select Groq or Claude. `scout/graph.py` connects the steps. `scout/schemas.py` defines the data passed between them.
2. `scout/request.py` reads the request. The model instructions for intake, title suggestions and search live in `scout/prompts.py`. Try “Data Analyst, Bangalore” for a direct search. Try “Engineer, Texas” and specify a discipline and city when asked. The graph saves progress in memory. The terminal resumes it on the same thread. Closing the process loses that progress.
3. `scout/jobs.py` asks the model to call the search tool. It checks the arguments against the plan before `scout/adzuna.py` requests up to 50 listings. `scout/matching.py` checks title and location words and merges matches by ID or URL.
4. The search stops at 30 unique matches or after two broader searches. The first retry uses a related title, the second expands the window from 30 to 60 days. A temporary API failure gets one retry of the same request. If a later request fails, the agent analyses the earlier matches and says so in the run notes.
5. `scout/analysis.py` sends the postings to the model in batches of 20 and gets back each posting's skills and pay period. `scout/metrics.py` does all the counting in Python: recent postings, top employers, pay median and middle 50%, and skills counted once per posting with spellings such as Postgres and PostgreSQL merged.
6. `scout/brief.py` asks the model only for the summary, a job title chosen from the searched or observed titles, and the hiring outlook. Every number and confidence tag comes from Python, in `scout/insights.py`. `scout/report.py` writes the JSON and renders the same object as Markdown.

## How the numbers are calculated

- **Pay disclosure** is postings with advertised pay divided by all relevant postings. Adzuna's estimated salaries do not count.
- **Comparable pay** uses one annual amount per posting in the search country's currency. A range counts as its midpoint. Adzuna already reports hourly, daily and monthly pay as yearly amounts, so no extra conversion is done. The median and middle 50% use Python's inclusive quartiles.
- **Recent** means posted in the last 7 days. A posting without a readable date is not counted as recent.
- **Confidence** depends on the postings behind each insight: Low below 5, Medium from 5 to 19, High from 20. These cutoffs separate a handful of examples from a repeated pattern. They are not a statistical test. If the search ended below its target, every tag drops one level. A pay insight is based on the postings with pay, not all postings.
- The brief's JSON maps every posting ID to its source link, so each insight can be traced back to its postings.

## Known limitations

- The results are a sample. Each search reads only the first page of 50 results, so a run analyses at most about 150 postings. Batching handles more than 200 (tested offline), but live runs do not reach that size.
- Pay stays in the search country's currency. A requested currency is noted in the run notes but not converted.
- Paused runs live in memory, so restarting the CLI or server loses them.
- Word matching can miss synonyms and location aliases.
- Seniority and work arrangements are passed to the model but are not independently verified against each job description.
- Adzuna descriptions are short snippets, so skill counts reflect what those snippets mention.
- Postings show employer demand, not how many candidates are available.

## Samples

`samples/clear-request/` (Data Analyst, Bangalore) and `samples/ambiguous-request/` (Engineer, Texas) are live runs with Groq `openai/gpt-oss-120b` and Adzuna. Each holds `request.json` with the questions and answers, `brief.json` and `brief.md`. The design decisions and observed failures are in [docs/write-up.md](docs/write-up.md).

## Offline checks

Run `.venv/bin/python -m pytest -q` without API keys. The tests run the graph with simulated model replies and HTTP responses. They cannot verify live model behaviour or API coverage.
