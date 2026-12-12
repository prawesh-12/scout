import { ArrowRight, CircleAlert, LoaderCircle, Radar, SearchX, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import BriefView from "./BriefView";
import type { Message, Session } from "./session";
import { PRIMARY_BUTTON } from "./ui";

function AgentAvatar() {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-white">
      <Radar className="size-5" aria-hidden />
    </span>
  );
}

// Agent: avatar, name and time on one line, the content in a grey bubble below
function AgentMessage({ at, label, children, wide = false }: {
  at: string;
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex gap-3">
      <AgentAvatar />
      <div className={`min-w-0 ${wide ? "flex-1" : "max-w-[85%]"}`}>
        <p className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-neutral-900">Scout</span>
          <span className="text-xs text-neutral-400">{at}</span>
          <span className="eyebrow">{label}</span>
        </p>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

function Bubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl rounded-tl-md bg-neutral-100 px-4 py-3 text-sm leading-relaxed text-neutral-800">
      {children}
    </div>
  );
}

// Recruiter: mirrored to the right in a tinted bubble
function UserMessage({ at, children }: { at: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-end gap-3">
      <div className="flex max-w-[80%] flex-col items-end">
        <p className="flex items-center gap-2 text-sm">
          <span className="text-xs text-neutral-400">{at}</span>
          <span className="font-semibold text-neutral-900">You</span>
        </p>
        <div className="mt-2 rounded-2xl rounded-tr-md bg-mist px-4 py-3 text-sm leading-relaxed text-neutral-800">
          {children}
        </div>
      </div>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-200 text-amber-900">
        <UserRound className="size-5" aria-hidden />
      </span>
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
    <form onSubmit={submit} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-4 py-3">
        <span className="eyebrow text-neutral-700">Clarify · {questions.length} questions</span>
        {answered ? (
          <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[11px] text-neutral-500 uppercase">
            Answered
          </span>
        ) : (
          <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-700 uppercase ring-1 ring-amber-200">
            Needs you
          </span>
        )}
      </div>
      {questions.map((question, index) => (
        <div key={question} className="flex gap-4 border-b border-neutral-100 px-4 py-4 last-of-type:border-b-0">
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-neutral-300 font-mono text-xs text-neutral-600">
            {index + 1}
          </span>
          <div className="flex-1">
            <label htmlFor={`answer-${index}`} className="text-sm font-medium text-neutral-900">
              {question}
            </label>
            {!answered && (
              <input
                id={`answer-${index}`}
                className="mt-2 min-h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm focus:border-ink focus:ring-2 focus:ring-neutral-200 focus:outline-none"
                value={answers[question] ?? ""}
                onChange={(e) => setAnswers({ ...answers, [question]: e.target.value })}
                disabled={busy}
              />
            )}
          </div>
        </div>
      ))}
      {!answered && (
        <div className="border-t border-neutral-200 px-4 py-3">
          <button className={`${PRIMARY_BUTTON} font-mono text-xs uppercase`} disabled={!ready || busy}>
            <ArrowRight className="size-4" aria-hidden /> Continue search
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
        <AgentMessage at={message.at} label="Needs details" wide>
          <div className="mb-3">
            <Bubble>Before I search, I need a little more detail.</Bubble>
          </div>
          <QuestionsCard
            questions={message.questions}
            answered={message.answered}
            busy={busy}
            onAnswer={onAnswer}
          />
        </AgentMessage>
      );
    case "brief":
      return (
        <AgentMessage at={message.at} label="Brief ready" wide>
          <div className="mb-4">
            <Bubble>
              Here is the market brief for {message.brief.role} in {message.brief.location}. Every
              number comes from the postings listed under Sources.
            </Bubble>
          </div>
          <BriefView brief={message.brief} markdown={message.markdown} />
        </AgentMessage>
      );
    case "stopped":
      return (
        <AgentMessage at={message.at} label="Stopped">
          <Bubble>
            <span className="flex items-start gap-2">
              <SearchX className="mt-0.5 size-5 shrink-0 text-neutral-500" aria-hidden />
              {message.message}
            </span>
          </Bubble>
        </AgentMessage>
      );
    case "error":
      return (
        <AgentMessage at={message.at} label="Error">
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            {message.text}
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
    <div className="space-y-6">
      <div className="flex justify-center">
        <span className="rounded-full border border-neutral-200 px-3 py-0.5 text-xs text-neutral-500">Today</span>
      </div>
      {session.messages.map((message, index) => (
        <div key={index} ref={index === count - 1 ? latest : undefined} className="scroll-mt-4">
          <MessageView message={message} busy={busy} onAnswer={onAnswer} />
        </div>
      ))}
      {busy && (
        <AgentMessage at="now" label="Working">
          <Bubble>
            <span role="status" className="flex items-center gap-2">
              <LoaderCircle className="size-5 animate-spin text-brand-600" aria-hidden />
              Reading the request, searching Adzuna and analysing postings. This can take a minute.
            </span>
          </Bubble>
        </AgentMessage>
      )}
    </div>
  );
}
