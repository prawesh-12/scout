# Talent Market Scout Agent

A talent scout agent that turns a hiring request into a market brief. The brief is built from real job postings. It shows how many jobs are open, what they pay, which skills employers want, and how hard the role will be to fill.

You enter a role and a location in the terminal or on the web page. If the request is unclear, the agent asks you a few questions. Then it searches Adzuna, analyses the matching postings, and writes the brief as JSON and Markdown.

![The Talent Market Scout start page](docs/landing.png)

---

## Architecture

The recruiter sends a request. If it is unclear, the agent pauses and asks for the missing details. Then it searches the jobs API, retries up to two times when there are too few matches, and sends back one brief.

![How the agent works with the recruiter](docs/overview.png)

The graph below shows the same flow as code. Each box is a node in `scout/graph.py`, and each diamond is a routing decision.

<p align="center">
  <img src="docs/graph.png" alt="How a request moves through the graph" width="480">
</p>

---

## Tech stack

| Part | Tools |
| --- | --- |
| Agent | Python 3.12, LangGraph for the graph, pause, resume, and in-memory checkpointer, LangChain for tool calls and structured output |
| Model | Groq `openai/gpt-oss-120b` by default, Gemini `gemini-3.5-flash-lite`, or Claude |
| Jobs data | Adzuna jobs API, called with httpx |
| Data models | Pydantic |
| Server | FastAPI and Uvicorn |
| Web page | React 19, TypeScript, Vite, and Tailwind CSS |
| Tests | pytest, with simulated model and API replies |

---

## Set up the project

You need Python 3.12. Run these commands from the project root on Linux or macOS.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
```

Open `.env` and add your Adzuna app ID and key. Then set `LLM_PROVIDER` and the key for that provider. You can leave the other provider keys empty.

| Provider | `LLM_PROVIDER` | Key | Model setting |
| --- | --- | --- | --- |
| Groq | `groq` | `GROQ_API_KEY` | `GROQ_MODEL` |
| Gemini | `gemini` | `GEMINI_API_KEY` | `GEMINI_MODEL` |
| Claude | `anthropic` | `ANTHROPIC_API_KEY` | `ANTHROPIC_MODEL` |

Pick a model that your account can use and that supports tool calls. Keep your keys in `.env`. Git ignores that file.

---

## Run it in the terminal

```bash
.venv/bin/python main.py
```

The agent saves `request.json`, `brief.json`, and `brief.md` in `output/`. To save them in another folder, pass the folder name.

```bash
.venv/bin/python main.py samples/clear-request
```

Each live request uses your provider and Adzuna quotas.

---

## Run the web page

The web page uses the same graph through a small FastAPI server in `api.py`. You need Node 22 or later to build the page.

```bash
cd web && npm install && npm run build && cd ..
.venv/bin/uvicorn api:app --port 8000
```

Then follow these steps:

1. Open http://localhost:8000.
2. Pick a model under the message box. A provider without a key shows **No key**.
3. Enter a request and answer any questions.
4. Read the brief or download it.

To work on the page, run `npm run dev` in `web/` instead of the build. Vite sends `/api` requests to port 8000.

| Endpoint | What it does |
| --- | --- |
| `GET /api/providers` | Lists the providers and says which ones have a key. |
| `POST /api/runs` with `{"request": "...", "provider": "groq"}` | Starts a run on a new thread. It returns questions, a brief, or a stop message. |
| `POST /api/runs/{thread_id}/answers` with `{"answers": {...}}` | Resumes the paused run with `Command(resume=answers)`. |

The server keeps paused runs in memory. If the server restarts, those runs are lost.

---

## How to deploy on Render

The `Dockerfile` builds the web page and starts the API in one container. The `render.yaml` file describes the Render service.

1. Sign in to Render with GitHub.
2. Choose **New > Blueprint** and connect this repository. Render reads `render.yaml` and creates a free web service named `scout`.
3. Enter `GROQ_API_KEY`, `GEMINI_API_KEY`, `ADZUNA_APP_ID`, and `ADZUNA_APP_KEY`. Leave `ANTHROPIC_API_KEY` empty if you have no Claude key. The page then shows Claude as **No key**.
4. Click **Deploy**. When the build ends, Render gives you a URL such as `https://scout-xxxx.onrender.com`. The page and the API share that URL.

To test the same container on your computer, run:

```bash
docker build -t scout .
docker run --env-file .env -e PORT=8000 -p 8000:8000 scout
```

Keep these points in mind after you deploy:

- A free service sleeps after 15 minutes without visits. The next visit takes about a minute to wake it up.
- The service runs as one process, because paused runs are kept in memory. Do not add more workers.
- Anyone with the link can use your API quotas.

---

## How a request moves through the code

1. `main.py` starts a new thread. `scout/providers.py` creates the Groq, Gemini, or Claude model. `scout/graph.py` connects the steps, and `scout/schemas.py` defines the data that passes between them.
2. `scout/request.py` reads the request. It always asks for the field when the role is a broad title such as "Engineer". It stops with a clear message when Adzuna has no data for the country. The prompts for intake, title ideas, and search are in `scout/prompts.py`. The graph saves its progress in memory, and the terminal resumes it on the same thread. If you close the process, that progress is lost.
3. `scout/jobs.py` asks the model to call the search tool. The code checks the arguments against the search plan. Then `scout/adzuna.py` requests up to 50 postings. `scout/matching.py` keeps postings whose title and location match, and removes duplicates by ID or URL.
4. The search stops at 30 unique matches or after two broader searches. The first retry uses a related title. The second retry widens the date window from 30 to 60 days. A temporary API failure gets one retry. If a later search fails, the agent analyses the earlier matches and says so in the run notes.
5. `scout/analysis.py` sends the postings to the model in batches of 20. The model returns the skills in each posting. `scout/metrics.py` does all the counting in Python. It counts recent postings and top employers, and it computes the median pay and the middle 50%. It counts each skill once per posting and merges spellings such as Postgres and PostgreSQL.
6. `scout/brief.py` asks the model for three things only: the summary, a job title, and the hiring outlook. The job title must be one of the searched or observed titles. Python sets every number and every confidence tag, in `scout/insights.py`. `scout/report.py` writes the JSON and renders the same data as Markdown.

To try it, enter "Data Analyst, Bangalore" for a direct search. Enter "Engineer, Texas" to see the clarifying questions.

---

## How the numbers are calculated

- **Pay disclosure** is the number of postings with advertised pay, divided by all relevant postings. Adzuna's estimated salaries do not count.
- **Pay** uses one yearly amount per posting, in the currency of the search country. A salary range counts as its midpoint. Adzuna already turns hourly, daily, and monthly pay into yearly amounts, so the code does not convert it again. The median and the middle 50% use Python's inclusive quartiles.
- **Recent** means posted in the last 7 days. A posting without a readable date does not count as recent.
- **Confidence** depends on how many postings support an insight. Fewer than 5 is Low, 5 to 19 is Medium, and 20 or more is High. These cutoffs separate a few examples from a repeated pattern. They are not a statistical test. If the search ended below its target of 30, every tag drops one level. A pay insight counts only the postings that show pay.
- The JSON brief maps every posting ID to its source link. You can trace each insight back to its postings.

---

## Known limitations

- The results are a sample. Each search reads only the first page of 50 results, so a run analyses about 150 postings at most. The code splits more than 200 postings into batches, and an offline test checks that. Live runs never get that large.
- Pay stays in the currency of the search country. If you ask for another currency, the run notes say so, but the code does not convert it.
- Paused runs live in memory. If the terminal or the server restarts, they are lost.
- Word matching can miss synonyms and other names for a place.
- The model receives the seniority and the work arrangement, but the code does not check them against each posting.
- Adzuna gives a short part of each job description. Skill counts show only what those parts mention.
- Postings show how many employers are hiring. They do not show how many candidates are available.

---

## Samples

The `samples/` folder has two live runs with Groq `openai/gpt-oss-120b` and Adzuna:

- `samples/clear-request/` is "Data Analyst, Bangalore". The agent searches right away.
- `samples/ambiguous-request/` is "Engineer, Texas". The agent asks two questions first.

Each folder holds `request.json` with the questions and answers, plus `brief.json` and `brief.md`. The design decisions and the failures we found are in [the write-up](docs/write-up.md).

---

## Run the tests

```bash
.venv/bin/python -m pytest -q
```

The tests need no API keys. They run the graph with simulated model replies and HTTP responses. They cannot check how a live model behaves or how much of the Adzuna API the code covers.
