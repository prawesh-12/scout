import type { MarketBrief, PlanEdit, RunResponse, SearchPlan } from "./api";

export type Message = { at: string } & (
  | { kind: "request"; text: string }
  | { kind: "questions"; questions: string[]; answered: boolean }
  | { kind: "answers"; answers: Record<string, string> }
  | { kind: "plan"; plan: SearchPlan; reviewed: boolean }
  | { kind: "planReply"; edit: PlanEdit }
  | { kind: "brief"; brief: MarketBrief; markdown: string }
  | { kind: "stopped"; message: string }
  | { kind: "error"; text: string }
);

const STORAGE_KEY = "talent-market-scout:sessions:v1";

const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export type Session = {
  id: string;
  request: string;
  threadId: string | null;
  status: "working" | "questions" | "plan" | "done" | "stopped" | "error";
  messages: Message[];
  searchNotes: string[];
  startedAt: number;
  finishedAt?: number;
};

export function newSession(request: string): Session {
  return {
    id: crypto.randomUUID(),
    request,
    threadId: null,
    status: "working",
    messages: [{ kind: "request", text: request, at: now() }],
    searchNotes: [],
    startedAt: Date.now(),
  };
}

export function applyResponse(session: Session, response: RunResponse): Session {
  const next: Session = { ...session, threadId: response.thread_id, status: response.status };
  if (response.status === "questions") {
    return {
      ...next,
      messages: [...session.messages, { kind: "questions", questions: response.questions, answered: false, at: now() }],
    };
  }
  if (response.status === "plan") {
    return {
      ...next,
      messages: [...session.messages, { kind: "plan", plan: response.plan, reviewed: false, at: now() }],
    };
  }
  if (response.status === "done") {
    const message: Message = { kind: "brief", brief: response.brief, markdown: response.markdown, at: now() };
    return {
      ...next,
      finishedAt: Date.now(),
      messages: [...session.messages, message],
      searchNotes: response.search_notes,
    };
  }
  return {
    ...next,
    finishedAt: Date.now(),
    messages: [...session.messages, { kind: "stopped", message: response.message, at: now() }],
    searchNotes: response.notes,
  };
}

export function applyAnswers(session: Session, answers: Record<string, string>): Session {
  const messages = session.messages.map((message) =>
    message.kind === "questions" ? { ...message, answered: true } : message,
  );
  return {
    ...session,
    status: "working",
    startedAt: Date.now(),
    finishedAt: undefined,
    messages: [...messages, { kind: "answers", answers, at: now() }],
  };
}

export function applyPlanReply(session: Session, edit: PlanEdit): Session {
  const messages = session.messages.map((message) =>
    message.kind === "plan" ? { ...message, reviewed: true } : message,
  );
  return {
    ...session,
    status: "working",
    startedAt: Date.now(),
    finishedAt: undefined,
    messages: [...messages, { kind: "planReply", edit, at: now() }],
  };
}

export function applyError(session: Session, text: string): Session {
  return {
    ...session,
    status: "error",
    finishedAt: Date.now(),
    messages: [...session.messages, { kind: "error", text, at: now() }],
  };
}

export function latestBrief(session: Session) {
  const message = session.messages.findLast((m) => m.kind === "brief");
  return message?.kind === "brief" ? message : null;
}

export function loadSessions(): Session[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((session: Session) =>
      session.status === "working"
        ? {
            ...session,
            status: "stopped",
            finishedAt: session.finishedAt ?? Date.now(),
            messages: [
              ...session.messages,
              { kind: "stopped", message: "Run was interrupted when the page reloaded.", at: now() },
            ],
          }
        : session,
    );
  } catch {
    return [];
  }
}

export function saveSessions(sessions: Session[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
  } catch {
  }
}

export function preview(session: Session): string {
  const last = session.messages[session.messages.length - 1];
  if (session.status === "working") return "Researching live postings…";
  switch (last.kind) {
    case "questions":
      return last.questions[0];
    case "plan":
      return "Review the search plan";
    case "brief":
      return `${last.brief.outlook.rating} · ${last.brief.analysis.posting_count} posting${last.brief.analysis.posting_count === 1 ? "" : "s"}`;
    case "stopped":
      return last.message;
    case "error":
      return last.text;
    default:
      return session.request;
  }
}
