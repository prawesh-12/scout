import {
  BarChart3,
  CircleAlert,
  FileText,
  Inbox,
  LoaderCircle,
  MessageCircleQuestion,
  Plus,
  Radar,
  Search,
  SearchX,
  SendHorizontal,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { sendAnswers, startRun, type RunResponse } from "./api";
import DetailsPanel from "./DetailsPanel";
import { applyAnswers, applyError, applyResponse, newSession, preview, type Session } from "./session";
import Thread from "./Thread";
import { IconTile } from "./ui";

const EXAMPLES: { icon: LucideIcon; request: string; note: string }[] = [
  { icon: BarChart3, request: "Data Analyst, Bangalore", note: "Clear, so it goes straight to search" },
  { icon: MessageCircleQuestion, request: "Engineer, Texas", note: "Vague on purpose, so the agent asks first" },
  { icon: Stethoscope, request: "Registered Nurse, London", note: "A different country and currency" },
];

const STATUS: Record<Session["status"], { label: string; pill: string; icon: LucideIcon; tone: "neutral" | "brand" | "amber" | "red" }> = {
  working: { label: "Working", pill: "bg-brand-50 text-brand-700", icon: LoaderCircle, tone: "brand" },
  questions: { label: "Needs you", pill: "bg-amber-50 text-amber-700", icon: MessageCircleQuestion, tone: "amber" },
  done: { label: "Ready", pill: "bg-neutral-100 text-neutral-700", icon: FileText, tone: "neutral" },
  stopped: { label: "Stopped", pill: "bg-neutral-100 text-neutral-700", icon: SearchX, tone: "neutral" },
  error: { label: "Error", pill: "bg-red-50 text-red-700", icon: CircleAlert, tone: "red" },
};

const FILTERS = [
  { label: "All", match: () => true },
  { label: "Needs you", match: (s: Session) => s.status === "questions" },
  { label: "Ready", match: (s: Session) => s.status === "done" },
  { label: "Stopped", match: (s: Session) => s.status === "stopped" || s.status === "error" },
];

export default function App() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(0);
  const active = sessions.find((session) => session.id === activeId) ?? null;
  const visible = sessions.filter(
    (s) => FILTERS[filter].match(s) && s.request.toLowerCase().includes(search.toLowerCase()),
  );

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
        ? "The agent is working…"
        : "Write your hiring request, e.g. Data Analyst, Bangalore";

  return (
    <div className="min-h-screen sm:p-4 lg:p-6">
      <div className="mx-auto grid h-screen max-w-[1680px] overflow-hidden bg-white sm:h-[calc(100vh-2rem)] sm:rounded-3xl sm:border-[6px] sm:border-white/60 sm:shadow-[0_10px_50px_rgba(15,23,42,0.08)] lg:h-[calc(100vh-3rem)] lg:grid-cols-[68px_300px_1fr] xl:grid-cols-[68px_300px_1fr_340px]">
        {/* Icon rail */}
        <nav className="hidden flex-col items-center gap-2 border-r border-neutral-200 bg-neutral-50 py-4 lg:flex" aria-label="Main">
          <span className="mb-3 grid size-11 place-items-center rounded-full bg-ink text-white">
            <Radar className="size-6" aria-hidden />
          </span>
          <button onClick={() => setActiveId(null)} aria-label="New brief" title="New brief"
            className="grid size-11 place-items-center rounded-xl text-neutral-600 hover:bg-white hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-brand-600">
            <Plus className="size-6" aria-hidden />
          </button>
          <span aria-current="page" title="Briefs" className="grid size-11 place-items-center rounded-xl bg-white text-neutral-900 shadow-sm ring-1 ring-neutral-200">
            <Inbox className="size-6" aria-hidden />
          </span>
        </nav>

        {/* Briefs list */}
        <aside className="hidden min-h-0 flex-col border-r border-neutral-200 lg:flex">
          <div className="flex items-center justify-between px-4 pt-5">
            <h1 className="text-lg font-bold text-neutral-900">Briefs</h1>
            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">{sessions.length}</span>
          </div>
          <div className="px-4 pt-4">
            <label className="flex min-h-10 items-center gap-2 rounded-xl border border-neutral-200 px-3 focus-within:border-neutral-400">
              <Search className="size-4 text-neutral-400" aria-hidden />
              <span className="sr-only">Search briefs</span>
              <input className="flex-1 bg-transparent text-sm focus:outline-none" placeholder="Search briefs"
                value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
          </div>
          <div className="flex gap-2.5 border-b border-neutral-200 px-4 pt-4" role="tablist">
            {FILTERS.map((item, index) => (
              <button key={item.label} role="tab" aria-selected={filter === index} onClick={() => setFilter(index)}
                className={`-mb-px border-b-2 pb-2 text-[13px] whitespace-nowrap ${filter === index ? "border-ink font-semibold text-neutral-900" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>
                {item.label} ({sessions.filter(item.match).length})
              </button>
            ))}
          </div>
          <ul className="flex-1 overflow-y-auto">
            {visible.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-neutral-500">
                {sessions.length ? "No briefs match." : "Briefs you run in this tab appear here."}
              </li>
            )}
            {visible.map((session) => {
              const status = STATUS[session.status];
              return (
                <li key={session.id}>
                  <button onClick={() => setActiveId(session.id)}
                    className={`flex w-full gap-3 border-l-2 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-brand-600 ${session.id === activeId ? "border-ink bg-neutral-50" : "border-transparent hover:bg-neutral-50"}`}>
                    <IconTile icon={status.icon} tone={status.tone} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-neutral-900">{session.request}</span>
                        <span className="shrink-0 text-xs text-neutral-400">{session.messages[0].at}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-neutral-500">{preview(session)}</span>
                      <span className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${status.pill}`}>{status.label}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Conversation */}
        <main className="flex min-h-0 flex-col">
          <header className="flex items-center gap-3 border-b border-neutral-200 px-5 py-3.5">
            <IconTile icon={active ? STATUS[active.status].icon : Radar} tone={active ? STATUS[active.status].tone : "ink"} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-semibold text-neutral-900">{active ? active.request : "New brief"}</h2>
              <p className="text-xs text-neutral-500">Scout · LangGraph agent</p>
            </div>
            {active && (
              <span className={`rounded-md px-2 py-1 text-xs font-medium ${STATUS[active.status].pill}`}>{STATUS[active.status].label}</span>
            )}
            <button onClick={() => setActiveId(null)} aria-label="New brief"
              className="grid size-11 place-items-center rounded-xl border border-neutral-200 lg:hidden">
              <Plus className="size-5" aria-hidden />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
            {active ? (
              <div className="mx-auto max-w-3xl">
                <Thread session={active} onAnswer={answer} />
              </div>
            ) : (
              <div className="mx-auto flex max-w-2xl flex-col items-center pt-6 text-center sm:pt-14">
                <IconTile icon={Radar} size="xl" tone="ink" />
                <h2 className="mt-6 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">Size up a hiring market</h2>
                <p className="mt-3 max-w-lg text-neutral-600">
                  Name a role and a location. Scout asks if anything is unclear, reads real postings
                  and returns pay, skills, demand and a hiring outlook, with the evidence behind each number.
                </p>
                <div className="mt-8 grid w-full gap-3 text-left sm:grid-cols-3">
                  {EXAMPLES.map(({ icon, request, note }) => (
                    <button key={request} onClick={() => setDraft(request)}
                      className="rounded-2xl border border-neutral-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-neutral-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-brand-600">
                      <IconTile icon={icon} size="lg" tone="brand" />
                      <p className="mt-4 font-semibold text-neutral-900">{request}</p>
                      <p className="mt-1 text-sm text-neutral-500">{note}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form onSubmit={start} className="border-t border-neutral-200 px-5 py-4">
            <div className="mx-auto max-w-3xl rounded-2xl border border-neutral-200 focus-within:border-neutral-400">
              <label htmlFor="request" className="sr-only">Hiring request</label>
              <textarea id="request" rows={2} value={draft} disabled={locked} placeholder={placeholder}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                className="block w-full resize-none bg-transparent px-4 pt-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none disabled:cursor-not-allowed" />
              <div className="flex items-center justify-between gap-2 px-3 pb-3">
                <p className="text-xs text-neutral-400">Enter to send · Shift + Enter for a new line</p>
                <button disabled={locked || draft.trim().length < 3}
                  className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-30">
                  Send request <SendHorizontal className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </form>
        </main>

        {/* Brief details */}
        <aside className="hidden min-h-0 overflow-y-auto border-l border-neutral-200 xl:block">
          <DetailsPanel session={active} onNew={() => setActiveId(null)} />
        </aside>
      </div>
    </div>
  );
}
