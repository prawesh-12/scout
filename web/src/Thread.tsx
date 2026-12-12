import { ArrowRight, CircleAlert, LoaderCircle, Radar, SearchX } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import BriefView from "./BriefView";
import type { Message, Session } from "./session";
import { PRIMARY_BUTTON, titleCase } from "./ui";

// Agent: avatar, name and time on one line, the content below
function AgentMessage({ at, children }: { at: string; children: ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-ink text-white max-sm:hidden">
        <Radar className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex h-7 items-center gap-2 text-[13px]">
          <span className="font-semibold">Scout</span>
          <span className="text-xs text-muted">{at}</span>
        </p>
        <div className="space-y-2.5">{children}</div>
      </div>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-[13px] leading-relaxed">{children}</p>;
}

// Recruiter: right aligned in a tinted bubble
function UserMessage({ at, children }: { at: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-end">
      <p className="flex h-7 items-center gap-2 text-[13px]">
        <span className="text-xs text-muted">{at}</span>
        <span className="font-semibold">You</span>
      </p>
      <div className="max-w-[80%] rounded-lg rounded-tr-sm bg-accent-soft px-3 py-2 text-[13px] leading-relaxed">{children}</div>
    </div>
  );
}

function QuestionsCard({
  questions,
  answered,
  busy,
  onAnswer,
}: {
  questions: string[];
  answered: boolean;
  busy: boolean;
  onAnswer: (answers: Record<string, string>) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const ready = questions.every((question) => answers[question]?.trim());

  function submit(event: FormEvent) {
    event.preventDefault();
    if (ready) onAnswer(answers);
  }

  return (
    <form onSubmit={submit} className={`rounded-lg border bg-white ${answered ? "border-line" : "border-warn/40"}`}>
      <div className="flex h-10 items-center justify-between border-b border-line px-4">
        <span className="text-[13px] font-semibold">
          {questions.length} {questions.length === 1 ? "question" : "questions"} before I search
        </span>
        <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${answered ? "bg-surface text-muted" : "bg-warn-soft text-warn"}`}>
          {answered ? "Answered" : "Needs your answer"}
        </span>
      </div>
      <div className="space-y-3 p-4">
        {questions.map((question, index) => (
          <div key={question} className="flex gap-3">
            <span className="mt-px font-mono text-xs text-muted">{index + 1}.</span>
            <div className="flex-1">
              <label htmlFor={`answer-${index}`} className="text-[13px] font-medium">
                {question}
              </label>
              {!answered && (
                <input
                  id={`answer-${index}`}
                  className="mt-1.5 h-9 w-full rounded-md border border-line px-3 text-[13px] focus:border-accent focus:ring-2 focus:ring-accent-soft focus:outline-none"
                  value={answers[question] ?? ""}
                  onChange={(e) => setAnswers({ ...answers, [question]: e.target.value })}
                  disabled={busy}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      {!answered && (
        <div className="border-t border-line px-4 py-2.5">
          <button className={PRIMARY_BUTTON} disabled={!ready || busy}>
            Continue the search <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </form>
  );
}

function MessageView({
  message,
  busy,
  onAnswer,
}: {
  message: Message;
  busy: boolean;
  onAnswer: (answers: Record<string, string>) => void;
}) {
  switch (message.kind) {
    case "request":
      return <UserMessage at={message.at}>{message.text}</UserMessage>;
    case "answers":
      return (
        <UserMessage at={message.at}>
          {Object.values(message.answers).map((answer) => (
            <p key={answer}>{answer}</p>
          ))}
        </UserMessage>
      );
    case "questions":
      return (
        <AgentMessage at={message.at}>
          <QuestionsCard questions={message.questions} answered={message.answered} busy={busy} onAnswer={onAnswer} />
        </AgentMessage>
      );
    case "brief":
      return (
        <AgentMessage at={message.at}>
          <Note>
            The brief for {titleCase(message.brief.role)} in {message.brief.location} is ready. Every number links
            back to the postings under Evidence.
          </Note>
          <BriefView brief={message.brief} markdown={message.markdown} />
        </AgentMessage>
      );
    case "stopped":
      return (
        <AgentMessage at={message.at}>
          <p className="flex items-start gap-2 rounded-lg border border-line bg-white px-3 py-2.5 text-[13px]">
            <SearchX className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            {message.message}
          </p>
        </AgentMessage>
      );
    case "error":
      return (
        <AgentMessage at={message.at}>
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] text-bad">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {message.text} Try again, or check that the API server is running.
          </p>
        </AgentMessage>
      );
  }
}

export default function Thread({
  session,
  onAnswer,
}: {
  session: Session;
  onAnswer: (answers: Record<string, string>) => void;
}) {
  const busy = session.status === "working";
  const latest = useRef<HTMLDivElement>(null);
  const count = session.messages.length;

  // Bring each new message into view, so the brief is seen as soon as it arrives
  useEffect(() => {
    latest.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [count]);

  return (
    <div className="space-y-4">
      {session.messages.map((message, index) => (
        <div key={index} ref={index === count - 1 ? latest : undefined} className="scroll-mt-3">
          <MessageView message={message} busy={busy} onAnswer={onAnswer} />
        </div>
      ))}
      {busy && (
        <AgentMessage at="now">
          <p role="status" className="flex items-center gap-2 text-[13px] text-muted">
            <LoaderCircle className="size-4 animate-spin text-accent" aria-hidden />
            Reading the request, searching Adzuna and analysing postings. This can take a minute.
          </p>
        </AgentMessage>
      )}
    </div>
  );
}
