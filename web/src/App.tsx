import { useState, type FormEvent } from "react";
import { sendAnswers, startRun, type RunResponse } from "./api";
import BriefView from "./BriefView";

export default function App() {
  const [request, setRequest] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [run, setRun] = useState<RunResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent, call: () => Promise<RunResponse>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      setRun(await call());
      setAnswers({});
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setRequest("");
    setRun(null);
    setError("");
  }

  const questions = run?.status === "questions" ? run.questions : [];

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-slate-800">
      <h1 className="text-2xl font-semibold">Talent Market Scout</h1>
      <p className="mt-1 text-slate-500">
        Enter a role and location. The agent asks if anything is unclear, then
        analyses real job postings.
      </p>

      {!run && (
        <form className="mt-6 flex gap-2" onSubmit={(e) => submit(e, () => startRun(request))}>
          <input
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2"
            placeholder="e.g. Data Analyst, Bangalore"
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            disabled={loading}
          />
          <button
            className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
            disabled={loading || request.trim().length < 3}
          >
            Start
          </button>
        </form>
      )}

      {run?.status === "questions" && (
        <form
          className="mt-6 space-y-4 rounded-lg border border-amber-300 bg-amber-50 p-4"
          onSubmit={(e) => submit(e, () => sendAnswers(run.thread_id, answers))}
        >
          <p className="font-medium">A few questions before searching</p>
          {questions.map((question) => (
            <label key={question} className="block">
              <span className="text-sm">{question}</span>
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={answers[question] ?? ""}
                onChange={(e) => setAnswers({ ...answers, [question]: e.target.value })}
                disabled={loading}
              />
            </label>
          ))}
          <button
            className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
            disabled={loading || questions.some((q) => !answers[q]?.trim())}
          >
            Continue
          </button>
        </form>
      )}

      {loading && (
        <p className="mt-6 text-slate-500">
          Working. Searching and analysing postings can take a minute.
        </p>
      )}
      {error && <p className="mt-6 text-red-600">{error}</p>}

      {run?.status === "stopped" && (
        <div className="mt-6 rounded-lg border border-slate-200 p-4">
          <p className="font-medium">{run.message}</p>
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-500">
            {run.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {run?.status === "done" && <BriefView brief={run.brief} markdown={run.markdown} />}

      {run && run.status !== "questions" && (
        <button className="mt-6 text-sm underline" onClick={reset}>
          New request
        </button>
      )}
    </main>
  );
}
