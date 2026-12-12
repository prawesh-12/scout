import {
  ArrowRight,
  CircleAlert,
  LoaderCircle,
  MessageCircleQuestion,
  Radar,
  RotateCcw,
  Search,
  SearchX,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { sendAnswers, startRun, type RunResponse } from "./api";
import BriefView from "./BriefView";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "./ui";

const EXAMPLES = ["Data Analyst, Bangalore", "Engineer, Texas"];
const INPUT =
  "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 " +
  "placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 " +
  "disabled:bg-slate-100";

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
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
          <span className="grid size-10 place-items-center rounded-lg bg-brand-600 text-white">
            <Radar className="size-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Talent Market Scout</h1>
            <p className="text-sm text-slate-500">Hiring market briefs from real job postings</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {!run && (
          <form
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            onSubmit={(e) => submit(e, () => startRun(request))}
          >
            <label htmlFor="request" className="block font-semibold text-slate-900">
              Hiring request
            </label>
            <p className="mt-1 text-sm text-slate-500">
              Name a role and a location. The agent asks if anything is unclear.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                id="request"
                className={INPUT}
                placeholder="e.g. Data Analyst, Bangalore"
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                disabled={loading}
              />
              <button className={PRIMARY_BUTTON} disabled={loading || request.trim().length < 3}>
                {loading ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Search className="size-4" aria-hidden />
                )}
                Analyse market
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Try:</span>
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  className="rounded-full border border-slate-200 px-3 py-1 text-slate-600 hover:border-brand-600 hover:text-brand-700 disabled:opacity-50"
                  onClick={() => setRequest(example)}
                  disabled={loading}
                >
                  {example}
                </button>
              ))}
            </div>
          </form>
        )}

        {run?.status === "questions" && (
          <form
            className="rounded-xl border border-amber-200 bg-amber-50 p-6"
            onSubmit={(e) => submit(e, () => sendAnswers(run.thread_id, answers))}
          >
            <h2 className="flex items-center gap-2 font-semibold text-amber-900">
              <MessageCircleQuestion className="size-5" aria-hidden />
              A few questions before searching
            </h2>
            <div className="mt-4 space-y-4">
              {questions.map((question, index) => (
                <div key={question}>
                  <label htmlFor={`answer-${index}`} className="block text-sm font-medium text-slate-800">
                    {question}
                  </label>
                  <input
                    id={`answer-${index}`}
                    className={`${INPUT} mt-1`}
                    value={answers[question] ?? ""}
                    onChange={(e) => setAnswers({ ...answers, [question]: e.target.value })}
                    disabled={loading}
                  />
                </div>
              ))}
            </div>
            <button
              className={`${PRIMARY_BUTTON} mt-5`}
              disabled={loading || questions.some((q) => !answers[q]?.trim())}
            >
              {loading ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
              ) : (
                <ArrowRight className="size-4" aria-hidden />
              )}
              Continue search
            </button>
          </form>
        )}

        {loading && (
          <p role="status" className="flex items-center gap-2 text-sm text-slate-500">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            Searching and analysing postings. This can take a minute.
          </p>
        )}

        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}

        {run?.status === "stopped" && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <SearchX className="size-5 text-slate-500" aria-hidden />
              {run.message}
            </h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
              {run.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </section>
        )}

        {run?.status === "done" && <BriefView brief={run.brief} markdown={run.markdown} />}

        {run && run.status !== "questions" && (
          <button className={SECONDARY_BUTTON} onClick={reset}>
            <RotateCcw className="size-4" aria-hidden /> New request
          </button>
        )}
      </main>
    </div>
  );
}
