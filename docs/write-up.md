# Talent Market Scout: write-up

## Architecture

The agent is one LangGraph `StateGraph` with seven nodes and a typed state (`scout/schemas.py`). It makes two decisions, both in `scout/graph.py`:

1. **Is the request clear?** `route_after_intake` sends a vague request to `ask_questions` and a clear one to `plan_search`.
2. **Are there enough postings?** `route_after_search` analyses at 30 unique matches. Below that it broadens the search, at most twice: first a related title, then a 60-day window instead of 30. After that it continues with what it has and says so.

The model reads the request, suggests related titles, chooses the arguments for the `search_jobs` tool, extracts skills and pay period from postings in batches of 20, and writes the summary and outlook. Python does everything that must be exact: it checks tool arguments against the plan, removes duplicates, calculates pay and counts, and sets confidence tags. Each insight stores the IDs of the postings behind it, and the brief cannot be built if a count does not match its evidence.

## Human in the loop

`ask_questions` calls `interrupt(questions)`. The in-memory checkpointer saves the run under its thread ID. The terminal or the web page shows the questions and resumes the same thread with `Command(resume=answers)`. The answers are stored in state, and `read_request` reads the request again with them.

In the ambiguous sample, "Engineer, Texas" asked which discipline and whether to search the whole state or one city. The answers "Software engineering, backend" and "Austin" led to a Software Engineer search in Austin. If the answers stay vague, the agent asks one follow-up and then stops with an explanation.

## Failure modes

These were observed in live runs and fixed:

- **Malformed model output.** The first ambiguous run failed because a structured reply did not match its schema. Every structured call now retries once (`structured` in `scout/providers.py`).
- **A misleading summary.** The model said pay was "disclosed" when 6 of 50 postings showed pay. The prompt now receives the disclosure count and must describe it.
- **Credentials in links.** Adzuna's links carried the app ID as a tracking parameter. Query strings are now removed when a posting is read.
- **Pay converted twice.** Adzuna already reports hourly and daily pay as yearly amounts. The model also tagged "$50/hour" postings as hourly, so the code multiplied them again and one band reached USD 109 million. The extra conversion is removed.
- **Groq skipping the format.** Groq's forced tool call often came back as plain text. Groq now uses its JSON schema mode.

These are handled by design and covered by tests: timeouts, rate limits and server errors retry once. A later failed search keeps earlier matches. A first failed search stops with a clear message. A sparse search broadens. In the ambiguous sample, it went from 12 to 35 matches.

Known limits: Adzuna sends a short description snippet per posting, so skill counts are broad ("AI", "Analytics"). Each search reads one page of 50 results. Postings show demand, not candidate supply. Paused runs are lost when the process stops.

## What's next

1. Fetch fuller job descriptions so skill counts reflect requirements, not company introductions.
2. Use a persistent checkpointer, such as SQLite, so a paused run survives a server restart.
3. Add a second pause where the recruiter approves or edits the search plan before any API call.
