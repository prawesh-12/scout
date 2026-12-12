import type { MarketBrief, RunResponse } from "./api";

// One session is one hiring request and everything that happened to it
export type Message = { at: string } & (
  | { kind: "request"; text: string }
  | { kind: "questions"; questions: string[]; answered: boolean }
  | { kind: "answers"; answers: Record<string, string> }
  | { kind: "brief"; brief: MarketBrief; markdown: string }
  | { kind: "stopped"; message: string }
  | { kind: "error"; text: string }
);

const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export type Session = {
  id: string;
  request: string;
  threadId: string | null;
  status: "working" | "questions" | "done" | "stopped" | "error";
  messages: Message[];
  searchNotes: string[];
};

export function newSession(request: string): Session {
  return {
    id: crypto.randomUUID(),
    request,
    threadId: null,
    status: "working",
    messages: [{ kind: "request", text: request, at: now() }],
    searchNotes: [],
  };
}

// Turn one API response into the next message and status
export function applyResponse(session: Session, response: RunResponse): Session {
  const next = { ...session, threadId: response.thread_id, status: response.status };
  if (response.status === "questions") {
    return {
      ...next,
      messages: [...session.messages, { kind: "questions", questions: response.questions, answered: false, at: now() }],
    };
  }
  if (response.status === "done") {
    const message: Message = { kind: "brief", brief: response.brief, markdown: response.markdown, at: now() };
    return { ...next, messages: [...session.messages, message], searchNotes: response.search_notes };
  }
  return {
    ...next,
    messages: [...session.messages, { kind: "stopped", message: response.message, at: now() }],
    searchNotes: response.notes,
  };
}

export function applyAnswers(session: Session, answers: Record<string, string>): Session {
  const messages = session.messages.map((message) =>
    message.kind === "questions" ? { ...message, answered: true } : message,
  );
  return { ...session, status: "working", messages: [...messages, { kind: "answers", answers, at: now() }] };
}

export function applyError(session: Session, text: string): Session {
  return { ...session, status: "error", messages: [...session.messages, { kind: "error", text, at: now() }] };
}

export function latestBrief(session: Session) {
  const message = session.messages.findLast((m) => m.kind === "brief");
  return message?.kind === "brief" ? message : null;
}

// One line for the briefs list: the newest thing that happened
export function preview(session: Session): string {
  const last = session.messages[session.messages.length - 1];
  if (session.status === "working") return "Agent is working…";
  switch (last.kind) {
    case "questions":
      return last.questions[0];
    case "brief":
      return `${last.brief.outlook.rating} · ${last.brief.analysis.posting_count} postings`;
    case "stopped":
      return last.message;
    case "error":
      return last.text;
    default:
      return session.request;
  }
}
