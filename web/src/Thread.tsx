import {
  AlertCircleIcon,
  ArrowRight01Icon,
  FolderSearchIcon,
  HelpCircleIcon,
  CircleIcon,
  Loading03Icon,
  Radar01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import BriefView from "./BriefView";
import type { Message, Session } from "./session";
import { HIcon, PRIMARY_BUTTON, StatusIndicator, titleCase } from "./ui";

function AgentMessage({ at, children }: { at: string; children: ReactNode }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 text-[13px]">
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-ink text-white">
          <HIcon icon={Radar01Icon} size={14} />
        </span>
        <span className="font-semibold text-ink">Scout</span>
        <span className="text-muted tabular-nums">{at}</span>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function UserMessage({ at, children }: { at: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-end">
      <p className="mb-1.5 flex items-center gap-2 text-[13px]">
        <span className="text-muted tabular-nums">{at}</span>
        <span className="font-semibold text-ink">You</span>
      </p>
      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-4 py-2.5 text-[14px] leading-relaxed text-white sm:max-w-[75%]">
        {children}
      </div>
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
    <form
      onSubmit={submit}
      className={`overflow-hidden rounded-xl border bg-canvas ${answered ? "border-line" : "border-warn-line"}`}
    >
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line bg-subtle/60 px-4 py-2.5">
        <span className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-ink">
          <HIcon icon={HelpCircleIcon} size={16} className={answered ? "text-good" : "text-warn"} />
          <span className="truncate">
            {questions.length} {questions.length === 1 ? "question" : "questions"} to clarify
          </span>
        </span>
        <span className="shrink-0 whitespace-nowrap">
          <StatusIndicator label={answered ? "Answered" : "Needs answer"} tone={answered ? "good" : "warn"} />
        </span>
      </div>

      <div className="divide-y divide-line">
        {questions.map((question, index) => (
          <div key={question} className="flex gap-3 px-4 py-3.5">
            <span className="mt-0.5 text-[13px] font-medium text-muted tabular-nums">{index + 1}.</span>
            <div className="min-w-0 flex-1">
              <label htmlFor={`answer-${index}`} className="block text-[14px] font-medium text-ink">
                {question}
              </label>
              {!answered && (
                <input
                  id={`answer-${index}`}
                  placeholder="Type your answer..."
                  className="mt-2 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-[14px] text-ink placeholder:text-muted/70 transition-[border-color,box-shadow] duration-150 ease-out focus:border-accent focus:ring-2 focus:ring-accent-soft focus:outline-none"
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
        <div className="flex flex-col gap-3 border-t border-line bg-subtle/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-muted">Scout uses these details to narrow the Adzuna search.</p>
          <button type="submit" className={`${PRIMARY_BUTTON} w-full sm:w-auto`} disabled={!ready || busy}>
            <span>Continue search</span>
            <HIcon icon={ArrowRight01Icon} size={16} />
          </button>
        </div>
      )}
    </form>
  );
}

// The server answers only when the run ends, so these steps advance on typical
// timings from live runs. The last step stays open until the answer arrives.
const WORK_STEPS = [
  { after: 0, text: "Reading your request" },
  { after: 4, text: "Searching live postings on Adzuna" },
  { after: 12, text: "Reading skills from each posting" },
  { after: 32, text: "Measuring pay and demand, writing the brief" },
];
const TYPICAL_SECONDS = 50;

function WorkingCard({ startedAt }: { startedAt: number }) {
  const [elapsed, setElapsed] = useState(() => Math.max(0, (Date.now() - startedAt) / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed(Math.max(0, (Date.now() - startedAt) / 1000));
    }, 200);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  const current = WORK_STEPS.filter((step) => elapsed >= step.after).length - 1;
  const progress = Math.min(95, (elapsed / TYPICAL_SECONDS) * 100);

  return (
    <div role="status" className="rounded-xl border border-run-line bg-run-soft/50 px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-medium text-ink">Scout is working on your brief</p>
        <span className="text-[13px] font-medium text-run tabular-nums">{elapsed.toFixed(0)}s</span>
      </div>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-run-line/60">
        <div className="h-full rounded-full bg-run transition-[width] duration-200 ease-linear" style={{ width: `${progress}%` }} />
      </div>
      <ol className="mt-3 space-y-1.5">
        {WORK_STEPS.map((step, index) => (
          <li
            key={step.text}
            className={`flex items-center gap-2 text-[13px] ${index <= current ? "text-ink" : "text-muted/70"}`}
          >
            <HIcon
              icon={index < current ? Tick02Icon : index === current ? Loading03Icon : CircleIcon}
              size={14}
              className={index < current ? "text-good" : index === current ? "animate-spin text-run" : ""}
            />
            {step.text}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[12px] text-muted">A brief usually takes 30 to 60 seconds.</p>
    </div>
  );
}

function MessageView({
  message,
  busy,
  wasClarified,
  onAnswer,
}: {
  message: Message;
  busy: boolean;
  wasClarified: boolean;
  onAnswer: (answers: Record<string, string>) => void;
}) {
  switch (message.kind) {
    case "request":
      return <UserMessage at={message.at}>{message.text}</UserMessage>;
    case "answers":
      return (
        <UserMessage at={message.at}>
          <div className="space-y-1">
            {Object.values(message.answers).map((answer, idx) => (
              <p key={`${idx}-${answer}`}>{answer}</p>
            ))}
          </div>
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
          <p className="max-w-[65ch] text-[14px] leading-relaxed text-muted">
            Prepared the market brief for {titleCase(message.brief.role)} in {message.brief.location}.
          </p>
          <div className="border-t border-line pt-4">
            <BriefView brief={message.brief} markdown={message.markdown} wasClarified={wasClarified} />
          </div>
        </AgentMessage>
      );
    case "stopped":
      return (
        <AgentMessage at={message.at}>
          <div className="flex items-start gap-2.5 rounded-xl border border-line bg-subtle/60 px-4 py-3 text-[14px] text-ink">
            <HIcon icon={FolderSearchIcon} size={17} className="mt-0.5 text-muted" />
            <p className="leading-relaxed">{message.message}</p>
          </div>
        </AgentMessage>
      );
    case "error":
      return (
        <AgentMessage at={message.at}>
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-bad-line bg-bad-soft px-4 py-3 text-[14px] text-bad"
          >
            <HIcon icon={AlertCircleIcon} size={17} className="mt-0.5 text-bad" />
            <p className="leading-relaxed">
              {message.text}
              {!/try again/i.test(message.text) && " Try again, or verify that the API server is running."}
            </p>
          </div>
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
  const wasClarified = session.messages.some((m) => m.kind === "answers");

  useEffect(() => {
    latest.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [count, session.status]);

  return (
    <div className="min-w-0 w-full space-y-6 pb-8">
      {session.messages.map((message, index) => (
        <div key={`${message.kind}-${index}`} ref={index === count - 1 ? latest : undefined} className="scroll-mt-4">
          <MessageView message={message} busy={busy} wasClarified={wasClarified} onAnswer={onAnswer} />
        </div>
      ))}
      {busy && (
        <AgentMessage at="Now">
          <WorkingCard startedAt={session.startedAt} />
        </AgentMessage>
      )}
    </div>
  );
}
