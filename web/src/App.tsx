import {
  Check,
  CircleAlert,
  FileText,
  Inbox,
  LoaderCircle,
  MessageCircleQuestion,
  Plus,
  Radar,
  SearchX,
  SendHorizontal,
  type LucideIcon,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { sendAnswers, startRun, type RunResponse } from "./api";
import DetailsPanel from "./DetailsPanel";
import { applyAnswers, applyError, applyResponse, newSession, preview, type Session } from "./session";
import Thread from "./Thread";
import { IconTile, type Tone } from "./ui";

const EXAMPLES = [
  { request: "Data Analyst, Bangalore", note: "Clear, so it goes straight to search" },
  { request: "Engineer, Texas", note: "Vague, so Scout asks a few questions first" },
];

const STATUS: Record<Session["status"], { label: string; icon: LucideIcon; tone: Tone }> = {
  working: { label: "Working", icon: LoaderCircle, tone: "accent" },
  questions: { label: "Needs you", icon: MessageCircleQuestion, tone: "warn" },
  done: { label: "Ready", icon: FileText, tone: "good" },
  stopped: { label: "Stopped", icon: SearchX, tone: "neutral" },
  error: { label: "Error", icon: CircleAlert, tone: "bad" },
};

const PILLS: Record<Tone, string> = {
  neutral: "bg-surface text-muted",
  accent: "bg-accent-soft text-accent",
  ink: "bg-ink text-white",
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};

export default function App() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const active = sessions.find((session) => session.id === activeId) ?? null;

  function update(id: string, change: (session: Session) => Session) {
    setSessions((all) => all.map((session) => (session.id === id ? change(session) : session)));
  }

  async function run(id: string, call: () => Promise<RunResponse>) {
    try {
      const response = await call();
      update(id, (session) => applyResponse(session, response));
    } catch (failure) {
      const text = failure instanceof Error ? failure.message : "Something went wrong.";
      update(id, (session) => applyError(session, text));
    }
  }

  function start(event: FormEvent) {
    event.preventDefault();
    const request = draft.trim();
    if (request.length < 3) return;
    const session = newSession(request);
    setSessions((all) => [session, ...all]);
    setActiveId(session.id);
    setDraft("");
    run(session.id, () => startRun(request));
  }

  function answer(answers: Record<string, string>) {
    if (!active?.threadId) return;
    const { id, threadId } = active;
    update(id, (session) => applyAnswers(session, answers));
    run(id, () => sendAnswers(threadId, answers));
  }

  // The message box starts a new brief; it waits while a run is busy or paused
  const locked = active?.status === "working" || active?.status === "questions";
  const placeholder =
    active?.status === "questions"
      ? "Answer the questions above to continue"
      : active?.status === "working"
        ? "Scout is working…"
        : "e.g. Data Analyst, Bangalore";

  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-1 overflow-hidden bg-white lg:grid-cols-[56px_264px_minmax(0,1fr)] xl:grid-cols-[56px_264px_minmax(0,1fr)_300px]">
      {/* Icon rail */}
      <nav className="hidden flex-col items-center gap-1.5 border-r border-line bg-surface py-3 lg:flex" aria-label="Main">
        <span className="mb-2 grid size-9 place-items-center rounded-md bg-ink text-white" title="Talent Market Scout">
          <Radar className="size-5" aria-hidden />
        </span>
        <button onClick={() => setActiveId(null)} aria-label="New brief" title="New brief"
          className="grid size-9 place-items-center rounded-md text-muted hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
          <Plus className="size-5" aria-hidden />
        </button>
        <span aria-current="page" title="Briefs" className="grid size-9 place-items-center rounded-md bg-white text-ink ring-1 ring-line">
          <Inbox className="size-5" aria-hidden />
        </span>
      </nav>

      {/* Briefs list */}
      <aside className="hidden min-h-0 flex-col border-r border-line lg:flex">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
          <h1 className="text-[15px] font-semibold">Briefs</h1>
          <span className="font-mono text-xs text-muted">{sessions.length}</span>
        </div>
        <ul className="flex-1 overflow-y-auto">
          {sessions.length === 0 && (
            <li className="px-4 py-6 text-[13px] text-muted">Briefs you run in this tab are listed here.</li>
          )}
          {sessions.map((session) => {
            const status = STATUS[session.status];
            return (
              <li key={session.id} className="border-b border-line">
                <button onClick={() => setActiveId(session.id)}
                  className={`flex w-full gap-2.5 border-l-2 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-accent ${session.id === activeId ? "border-ink bg-surface" : "border-transparent hover:bg-surface"}`}>
                  <IconTile icon={status.icon} tone={status.tone} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-medium">{session.request}</span>
                      <span className="shrink-0 font-mono text-[11px] text-muted">{session.messages[0].at}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">{preview(session)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Conversation */}
      <main className="flex min-h-0 flex-col bg-surface/50">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white px-4">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-semibold">{active ? active.request : "New brief"}</h2>
            <p className="text-xs text-muted">Talent Market Scout</p>
          </div>
          {active && (
            <span className={`rounded px-2 py-0.5 text-xs font-medium ${PILLS[STATUS[active.status].tone]}`}>{STATUS[active.status].label}</span>
          )}
          <button onClick={() => setActiveId(null)} aria-label="New brief"
            className="grid size-9 place-items-center rounded-md border border-line lg:hidden">
            <Plus className="size-4" aria-hidden />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {active ? (
            <div className="mx-auto max-w-4xl">
              <Thread session={active} onAnswer={answer} />
            </div>
          ) : (
            <div className="mx-auto max-w-xl pt-8 sm:pt-16">
              <IconTile icon={Radar} size="lg" tone="ink" />
              <h2 className="mt-4 text-2xl font-semibold tracking-tight">Size up a hiring market before you post</h2>
              <p className="mt-2 text-[14px] text-muted">Type a role and a location. You get back:</p>
              <ul className="mt-2 space-y-1 text-[14px]">
                {[
                  "The salary band to advertise",
                  "The skills to put first in the job description",
                  "How hard the role will be to fill",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="size-4 shrink-0 text-good" aria-hidden /> {item}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] text-muted">
                If the request is vague, Scout asks you first. Every number links to the job postings it came from.
              </p>
              <p className="mt-6 label">Try an example</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {EXAMPLES.map(({ request, note }) => (
                  <button key={request} onClick={() => setDraft(request)}
                    className="rounded-lg border border-line bg-white px-3 py-2.5 text-left hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-accent">
                    <p className="text-[13px] font-medium">{request}</p>
                    <p className="mt-0.5 text-xs text-muted">{note}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={start} className="shrink-0 border-t border-line bg-white px-4 py-3">
          <div className="mx-auto flex max-w-4xl items-end gap-2 rounded-lg border border-line px-3 py-2 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent-soft">
            <label htmlFor="request" className="sr-only">Hiring request</label>
            <textarea id="request" rows={1} value={draft} disabled={locked} placeholder={placeholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              className="block min-h-9 flex-1 resize-none bg-transparent py-2 text-[14px] placeholder:text-muted/70 focus:outline-none disabled:cursor-not-allowed" />
            <button disabled={locked || draft.trim().length < 3} aria-label="Send request"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-ink px-3 text-[13px] font-medium text-white hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-30">
              Send <SendHorizontal className="size-4" aria-hidden />
            </button>
          </div>
        </form>
      </main>

      {/* Brief details */}
      <aside className="hidden min-h-0 overflow-y-auto border-l border-line xl:block">
        <DetailsPanel session={active} />
      </aside>
    </div>
  );
}
