import type { IconSvgElement } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  ArrowUp02Icon,
  Cancel01Icon,
  ChartHistogramIcon,
  CpuIcon,
  Delete02Icon,
  InboxIcon,
  Menu02Icon,
  PaintBoardIcon,
  Clock01Icon,
  PencilEdit02Icon,
  Radar01Icon,
  Search01Icon,
  SidebarLeft01Icon,
  SidebarRight01Icon,
  Stethoscope02Icon,
} from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  clearMemory,
  getMemory,
  getProviders,
  sendAnswers,
  sendPlan,
  startRun,
  type PlanEdit,
  type Preferences,
  type Provider,
  type RunResponse,
} from "./api";
import DetailsPanel from "./DetailsPanel";
import ModelSwitcher from "./ModelSwitcher";
import {
  applyAnswers,
  applyError,
  applyPlanReply,
  applyResponse,
  latestBrief,
  loadSessions,
  newSession,
  preview,
  saveSessions,
  type Session,
} from "./session";
import Thread from "./Thread";
import { HIcon, StatusIndicator, titleCase, type Tone } from "./ui";

const EXAMPLES: { request: string; note: string; icon: IconSvgElement }[] = [
  { request: "Data Analyst, Bangalore", note: "Clear scope, searches Adzuna right away", icon: ChartHistogramIcon },
  { request: "Engineer, Texas", note: "Broad scope, asks clarifying questions first", icon: CpuIcon },
  { request: "Product Designer, London", note: "UK salary bands and employer demand", icon: PaintBoardIcon },
  { request: "Registered Nurse, Toronto", note: "Healthcare hiring volume and top skills", icon: Stethoscope02Icon },
];

const STATUS: Record<Session["status"], { label: string; tone: Tone }> = {
  working: { label: "Working", tone: "run" },
  questions: { label: "Needs you", tone: "warn" },
  plan: { label: "Needs you", tone: "warn" },
  done: { label: "Ready", tone: "good" },
  stopped: { label: "Stopped", tone: "neutral" },
  error: { label: "Error", tone: "bad" },
};

// The latest stop or error of a run, shown on top of the chat box instead of in the thread.
function runNotice(session: Session | null) {
  const last = session?.messages.at(-1);
  if (last?.kind === "error") {
    const hint = /try again/i.test(last.text) ? "" : " Try again, or check that the API server is running.";
    return { text: last.text + hint, tone: "border-bad-line bg-bad-soft text-bad" };
  }
  if (last?.kind === "stopped") return { text: last.message, tone: "border-warn-line bg-warn-soft text-warn" };
  return null;
}

const DOT_COLORS: Record<Tone, string> = {
  neutral: "bg-muted",
  accent: "bg-accent-bright",
  run: "bg-run",
  good: "bg-good",
  warn: "bg-warn",
  bad: "bg-bad",
};

const FILTERS = ["All", "Ready", "Needs you"] as const;
const PROVIDER_KEY = "scout-provider";

function savedProvider(): string | null {
  try {
    return localStorage.getItem(PROVIDER_KEY);
  } catch {
    return null;
  }
}
type Filter = (typeof FILTERS)[number];

export default function App() {
  const [sessions, setSessions] = useState<Session[]>(() => loadSessions());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [provider, setProvider] = useState<string | null>(() => savedProvider());
  const [memory, setMemory] = useState<Preferences | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const active = sessions.find((session) => session.id === activeId) ?? null;
  const activeBrief = active ? latestBrief(active)?.brief : null;

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  const finished = sessions.filter((session) => session.status === "done").length;
  useEffect(() => {
    getMemory()
      .then(setMemory)
      .catch(() => setMemory(null));
  }, [finished]);

  function forget() {
    clearMemory().then(() => getMemory().then(setMemory)).catch(() => setMemory(null));
  }

  useEffect(() => {
    getProviders()
      .then((list) => {
        setProviders(list);
        setProvider((current) =>
          list.some((p) => p.id === current && p.available)
            ? current
            : (list.find((p) => p.available)?.id ?? null),
        );
      })
      .catch(() => setProviders([]));
  }, []);

  function chooseProvider(id: string) {
    setProvider(id);
    try {
      localStorage.setItem(PROVIDER_KEY, id);
    } catch {
      // The choice still applies for this visit.
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSidebarOpen(true);
        setMobileMenuOpen(true);
        window.setTimeout(() => searchRef.current?.focus(), 20);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
    if (inputRef.current) inputRef.current.style.height = "auto";
    setMobileMenuOpen(false);
    run(session.id, () => startRun(request, provider));
  }

  function answer(answers: Record<string, string>) {
    if (!active?.threadId) return;
    const { id, threadId } = active;
    update(id, (session) => applyAnswers(session, answers));
    run(id, () => sendAnswers(threadId, answers));
  }

  function review(edit: PlanEdit) {
    if (!active?.threadId) return;
    const { id, threadId } = active;
    update(id, (session) => applyPlanReply(session, edit));
    run(id, () => sendPlan(threadId, edit));
  }

  function removeSession(id: string) {
    setSessions((all) => all.filter((session) => session.id !== id));
    if (activeId === id) setActiveId(null);
  }

  function startNewBrief() {
    setActiveId(null);
    setMobileMenuOpen(false);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }

  function pickExample(text: string) {
    if (active) setActiveId(null);
    setDraft(text);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }

  const filteredSessions = sessions.filter((session) => {
    if (filter === "Ready" && session.status !== "done") return false;
    if (filter === "Needs you" && session.status !== "questions" && session.status !== "plan") return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    const brief = latestBrief(session)?.brief;
    return (
      session.request.toLowerCase().includes(q) ||
      brief?.role.toLowerCase().includes(q) ||
      brief?.location.toLowerCase().includes(q)
    );
  });

  const notice = runNotice(active);
  const locked = active?.status === "working" || active?.status === "questions" || active?.status === "plan";
  const canSend = !locked && provider !== null && draft.trim().length >= 3;
  const placeholder =
    active?.status === "questions"
      ? "Answer the questions above"
      : active?.status === "plan"
        ? "Approve or edit the search plan above"
        : active?.status === "working"
        ? "Scout is researching…"
        : "e.g. Data Analyst, Bangalore";

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
        <button
          type="button"
          onClick={startNewBrief}
          className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-ink text-white">
            <HIcon icon={Radar01Icon} size={15} />
          </span>
          <span className="truncate text-[15px] font-bold tracking-[-0.02em] text-ink">
            Talent Market Scout
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          className="hidden size-8 place-items-center rounded-lg text-muted transition-colors duration-150 ease-out hover:bg-muted-surface hover:text-ink lg:grid"
        >
          <HIcon icon={SidebarLeft01Icon} size={17} />
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close menu"
          className="grid size-8 place-items-center rounded-lg text-muted hover:bg-muted-surface hover:text-ink lg:hidden"
        >
          <HIcon icon={Cancel01Icon} size={16} />
        </button>
      </div>

      <div className="space-y-2.5 border-b border-line px-3 py-3">
        <button
          type="button"
          onClick={startNewBrief}
          className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg px-3 text-[13px] font-semibold transition-[background-color,border-color,color,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-accent ${
            active === null
              ? "bg-ink text-white shadow-2xs"
              : "border border-line bg-canvas text-ink shadow-2xs hover:border-line-strong hover:bg-subtle"
          }`}
        >
          <span className="flex items-center gap-2">
            <HIcon icon={PencilEdit02Icon} size={15} className={active === null ? "text-white" : "text-accent"} />
            <span>New brief</span>
          </span>
          {active !== null && <span className="text-[13px] font-normal text-muted">Compose</span>}
        </button>

        <div className="relative">
          <HIcon
            icon={Search01Icon}
            size={15}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search briefs…"
            aria-label="Search briefs"
            className="h-9 w-full rounded-lg border border-line bg-canvas pr-10 pl-8 text-[13px] text-ink placeholder:text-muted/80 transition-[border-color,box-shadow] duration-150 ease-out focus:border-accent focus:ring-2 focus:ring-accent-soft focus:outline-none"
          />
          {!query && (
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[13px] text-muted/70">
              ⌘K
            </span>
          )}
        </div>

        <div role="group" aria-label="Filter briefs" className="grid grid-cols-3 rounded-lg bg-muted-surface/70 p-0.5">
          {FILTERS.map((item) => {
            const selected = filter === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(item)}
                className={`h-7 rounded-md text-[13px] font-medium transition-colors duration-150 ease-out ${
                  selected ? "bg-canvas text-ink shadow-2xs" : "text-muted hover:text-ink"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="flex-1 overflow-y-auto px-2 py-2">
        {filteredSessions.length === 0 ? (
          <li className="px-3 py-10 text-center">
            <HIcon icon={InboxIcon} size={20} className="mx-auto mb-2 text-muted/70" />
            <p className="text-[13px] text-muted">
              {sessions.length === 0
                ? "Briefs you run in this browser appear here."
                : "No briefs match your current filter."}
            </p>
          </li>
        ) : (
          filteredSessions.map((session) => {
            const status = STATUS[session.status];
            const isSelected = session.id === activeId;
            const brief = latestBrief(session)?.brief;
            const title = brief ? titleCase(brief.role) : session.request;
            const subtitle = brief ? `${brief.location} · ${brief.analysis.posting_count} posting${brief.analysis.posting_count === 1 ? "" : "s"}` : preview(session);

            return (
              <li key={session.id} className="group relative mb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(session.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 pr-8 text-left transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-accent ${
                    isSelected ? "bg-canvas text-ink shadow-2xs ring-1 ring-line" : "hover:bg-canvas/60"
                  }`}
                >
                  <span
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${DOT_COLORS[status.tone]} ${
                      session.status === "working" ? "animate-pulse" : ""
                    }`}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-[14px] ${isSelected ? "font-semibold text-ink" : "font-medium text-ink"}`}>
                        {title}
                      </span>
                      <span className="shrink-0 text-[13px] text-muted tabular-nums">
                        {session.messages[0].at}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">{subtitle}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removeSession(session.id)}
                  aria-label={`Remove ${title}`}
                  title="Remove brief"
                  className="absolute top-2.5 right-1.5 grid size-6 place-items-center rounded text-muted opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 hover:bg-muted-surface hover:text-bad focus-visible:opacity-100"
                >
                  <HIcon icon={Delete02Icon} size={14} />
                </button>
              </li>
            );
          })
        )}
      </ul>

      <div className="flex h-11 shrink-0 items-center justify-between border-t border-line px-4 text-[13px] text-muted">
        <span>{sessions.length} {sessions.length === 1 ? "brief" : "briefs"}</span>
        {sessions.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSessions([]);
              setActiveId(null);
            }}
            className="font-medium text-muted transition-colors duration-150 ease-out hover:text-bad"
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  );

  const gridCols =
    sidebarOpen && inspectorOpen
      ? "lg:grid-cols-[276px_minmax(0,1fr)] xl:grid-cols-[276px_minmax(0,1fr)_300px]"
      : sidebarOpen && !inspectorOpen
        ? "lg:grid-cols-[276px_minmax(0,1fr)]"
        : !sidebarOpen && inspectorOpen
          ? "lg:grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_300px]"
          : "lg:grid-cols-[minmax(0,1fr)]";

  return (
    <div className={`grid h-dvh grid-cols-[minmax(0,1fr)] overflow-hidden bg-canvas ${gridCols}`}>
      {sidebarOpen && (
        <aside className="hidden min-h-0 border-r border-line lg:block" aria-label="Briefs history">
          {sidebarContent}
        </aside>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden
          />
          <aside className="relative z-10 h-full w-80 max-w-[85vw] border-r border-line bg-sidebar shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <main className="relative flex min-h-0 min-w-0 flex-col bg-canvas">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-canvas px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open briefs menu"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-ink transition-colors duration-150 ease-out hover:bg-subtle lg:hidden"
            >
              <HIcon icon={Menu02Icon} size={17} />
              <span>Briefs</span>
              {sessions.length > 0 && (
                <span className="text-[13px] text-muted tabular-nums">({sessions.length})</span>
              )}
            </button>

            {!sidebarOpen && (
              <div className="hidden items-center gap-1 lg:flex">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  title="Open sidebar"
                  aria-label="Open sidebar"
                  className="grid size-8 place-items-center rounded-lg text-muted transition-colors duration-150 ease-out hover:bg-subtle hover:text-ink"
                >
                  <HIcon icon={SidebarLeft01Icon} size={17} />
                </button>
                {active !== null && (
                  <button
                    type="button"
                    onClick={startNewBrief}
                    title="New brief"
                    aria-label="New brief"
                    className="grid size-8 place-items-center rounded-lg text-accent transition-colors duration-150 ease-out hover:bg-accent-soft"
                  >
                    <HIcon icon={PencilEdit02Icon} size={17} />
                  </button>
                )}
              </div>
            )}

            <h1 className="truncate text-[14px] font-semibold text-ink">
              {activeBrief
                ? `${titleCase(activeBrief.role)} · ${activeBrief.location}`
                : active
                  ? active.request
                  : "New market brief"}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {active && (
              <StatusIndicator
                label={STATUS[active.status].label}
                tone={STATUS[active.status].tone}
                pulse={active.status === "working"}
              />
            )}

            {active && (
              <button
                type="button"
                onClick={startNewBrief}
                aria-label="New brief"
                title="New brief"
                className="grid size-8 place-items-center rounded-lg text-accent transition-colors duration-150 ease-out hover:bg-accent-soft lg:hidden"
              >
                <HIcon icon={PencilEdit02Icon} size={17} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileInspectorOpen(true)}
              aria-label="Open pipeline inspector"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-muted transition-colors duration-150 ease-out hover:bg-subtle hover:text-ink xl:hidden"
            >
              <HIcon icon={SidebarRight01Icon} size={16} />
              <span className="max-sm:sr-only">Pipeline</span>
            </button>

            <button
              type="button"
              onClick={() => setInspectorOpen((open) => !open)}
              title={inspectorOpen ? "Collapse pipeline" : "Open pipeline"}
              aria-label={inspectorOpen ? "Collapse pipeline" : "Open pipeline"}
              className={`hidden size-8 place-items-center rounded-lg transition-colors duration-150 ease-out xl:grid ${
                inspectorOpen ? "bg-subtle text-ink" : "text-muted hover:bg-subtle hover:text-ink"
              }`}
            >
              <HIcon icon={SidebarRight01Icon} size={17} />
            </button>
          </div>
        </header>

        <div className="scroll-stable flex-1 overflow-x-hidden overflow-y-auto px-4 pt-6 pb-4 sm:px-8">
          {active ? (
            <div className="mx-auto w-full max-w-4xl min-w-0">
              <Thread session={active} onAnswer={answer} onReview={review} />
            </div>
          ) : (
            <div className="mx-auto flex max-w-2xl flex-col justify-center py-8 sm:py-14">
              <h2 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.03em] text-ink sm:text-[34px]">
                Size up a hiring market before you post.
              </h2>
              <p className="mt-3 max-w-[56ch] text-[14px] leading-relaxed text-muted">
                Enter a role and location below to get advertised pay bands, priority skills, hiring outlook, and verifiable Adzuna postings.
              </p>

              {memory && <MemoryPanel memory={memory} onPick={pickExample} onForget={forget} />}

              <div className="mt-8">
                <p className="mb-2 text-[13px] font-medium text-muted">Try a market query</p>
                <ul className="divide-y divide-line border-y border-line">
                  {EXAMPLES.map(({ request, note, icon }) => (
                    <li key={request}>
                      <button
                        type="button"
                        onClick={() => pickExample(request)}
                        className="group flex w-full items-center justify-between gap-4 py-3 text-left transition-colors duration-150 ease-out hover:bg-subtle/60 focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <HIcon icon={icon} size={17} className="text-muted group-hover:text-accent" />
                          <span className="min-w-0">
                            <span className="block truncate text-[14px] font-medium text-ink group-hover:text-accent">
                              {request}
                            </span>
                            <span className="block truncate text-[13px] text-muted">{note}</span>
                          </span>
                        </span>
                        <HIcon
                          icon={ArrowRight01Icon}
                          size={16}
                          className="text-muted/60 transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-accent"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 bg-canvas px-4 pt-2 pb-4 sm:px-8 sm:pb-5">
          <div className="mx-auto max-w-4xl">
            {notice && (
              <div
                role="alert"
                className={`mx-3 flex items-start gap-2 rounded-t-xl border border-b-0 px-3 py-2 text-[13px] leading-relaxed ${notice.tone}`}
              >
                <HIcon icon={AlertCircleIcon} size={15} className="mt-0.5 shrink-0" />
                <p>{notice.text}</p>
              </div>
            )}
            <form
              onSubmit={start}
              className="rounded-2xl border border-line bg-canvas p-3 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-line-strong focus-within:shadow-[0_4px_16px_rgba(0,0,0,0.06)]"
            >
              <label htmlFor="request" className="sr-only">
                Hiring request
              </label>
              <textarea
                ref={inputRef}
                id="request"
                rows={1}
                value={draft}
                disabled={locked}
                placeholder={placeholder}
                onChange={(e) => {
                  setDraft(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                className={`block max-h-[120px] min-h-10 w-full resize-none bg-transparent px-1 py-1 text-[14px] leading-relaxed text-ink placeholder:text-muted/75 focus:outline-none disabled:cursor-not-allowed ${
                  draft ? "overflow-y-auto" : "overflow-y-hidden"
                }`}
              />

              <div className="mt-2 flex items-center justify-between gap-4 pt-1">
                <ModelSwitcher
                  providers={providers}
                  selected={provider}
                  onSelect={chooseProvider}
                  disabled={locked}
                />

                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send request"
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed ${
                    canSend ? "bg-ink text-white hover:bg-[#26282e]" : "bg-muted-surface text-muted"
                  }`}
                >
                  <span>Scout</span>
                  <HIcon icon={ArrowUp02Icon} size={15} />
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>

      {inspectorOpen && (
        <aside className="hidden min-h-0 border-l border-line xl:block" aria-label="Pipeline inspector">
          <DetailsPanel session={active} />
        </aside>
      )}

      {mobileInspectorOpen && (
        <div className="fixed inset-0 z-40 flex justify-end xl:hidden">
          <div
            className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
            onClick={() => setMobileInspectorOpen(false)}
            aria-hidden
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-l border-line bg-canvas shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5 xl:hidden">
              <span className="text-[14px] font-semibold text-ink">Pipeline</span>
              <button
                type="button"
                onClick={() => setMobileInspectorOpen(false)}
                aria-label="Close inspector"
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
              >
                <HIcon icon={Cancel01Icon} size={16} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <DetailsPanel session={active} />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function MemoryPanel({
  memory,
  onPick,
  onForget,
}: {
  memory: Preferences;
  onPick: (request: string) => void;
  onForget: () => void;
}) {
  const saved = [
    memory.currency && `Currency ${memory.currency}`,
    memory.work_arrangement && titleCase(memory.work_arrangement),
    memory.days_back && `Last ${memory.days_back} days`,
    memory.target && `Target ${memory.target} postings`,
  ].filter(Boolean) as string[];
  if (!saved.length && !memory.recent_searches.length) return null;

  return (
    <div className="mt-8 rounded-xl border border-line bg-subtle/40 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
          <HIcon icon={Clock01Icon} size={15} className="text-accent" />
          Scout remembers
        </p>
        <button type="button" onClick={onForget} className="text-[13px] font-medium text-muted hover:text-bad">
          Forget
        </button>
      </div>
      {saved.length > 0 && (
        <p className="mt-1.5 text-[13px] text-muted">
          Used as defaults in your next plan: {saved.join(" · ")}
        </p>
      )}
      {memory.recent_searches.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {memory.recent_searches.map((search) => (
            <button
              key={search}
              type="button"
              onClick={() => onPick(search)}
              className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[13px] text-ink transition-colors duration-150 ease-out hover:border-accent hover:text-accent"
            >
              {search}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
