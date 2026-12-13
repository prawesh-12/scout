import {
  Add01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  HelpCircleIcon,
  Route01Icon,
  CircleIcon,
  Loading03Icon,
  Radar01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { PlanEdit, SearchPlan } from "./api";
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

const DAY_OPTIONS = [7, 14, 30, 60, 90];
const FIELD =
  "h-10 w-full rounded-lg border border-line bg-canvas px-3 text-[14px] text-ink transition-[border-color,box-shadow] duration-150 ease-out focus:border-accent focus:ring-2 focus:ring-accent-soft focus:outline-none disabled:bg-subtle disabled:text-muted";

function PlanCard({
  plan,
  reviewed,
  busy,
  onReview,
}: {
  plan: SearchPlan;
  reviewed: boolean;
  busy: boolean;
  onReview: (edit: PlanEdit) => void;
}) {
  const [titles, setTitles] = useState(plan.titles);
  const [location, setLocation] = useState(plan.location);
  const [daysBack, setDaysBack] = useState(plan.days_back);
  const [target, setTarget] = useState(plan.target);

  const titleList = titles.map((t) => t.trim()).filter(Boolean);
  const edit: PlanEdit = {};
  if (titleList.join("|") !== plan.titles.join("|")) edit.titles = titleList;
  if (location.trim() !== plan.location) edit.location = location.trim();
  if (daysBack !== plan.days_back) edit.days_back = daysBack;
  if (target !== plan.target) edit.target = target;
  const edited = Object.keys(edit).length > 0;
  const valid = titleList.length > 0 && titleList.length <= 4 && location.trim().length >= 2 && target >= 5 && target <= 500;
  const locked = reviewed || busy;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid) onReview(edit);
  }

  return (
    <form
      onSubmit={submit}
      className={`overflow-hidden rounded-xl border bg-canvas ${reviewed ? "border-line" : "border-warn-line"}`}
    >
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line bg-subtle/60 px-4 py-2.5">
        <span className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-ink">
          <HIcon icon={Route01Icon} size={16} className={reviewed ? "text-good" : "text-warn"} />
          <span className="truncate">Search plan</span>
        </span>
        <StatusIndicator label={reviewed ? "Approved" : "Needs approval"} tone={reviewed ? "good" : "warn"} />
      </div>

      <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
        <fieldset className="sm:col-span-2">
          <legend className="text-[13px] font-medium text-ink">Job titles (up to 4)</legend>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
            {titles.map((title, index) => (
              <div key={index} className="relative">
                <input
                  aria-label={`Job title ${index + 1}`}
                  className={`${FIELD} pr-9`}
                  value={title}
                  onChange={(e) => setTitles(titles.map((t, i) => (i === index ? e.target.value : t)))}
                  disabled={locked}
                />
                {!locked && titles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setTitles(titles.filter((_, i) => i !== index))}
                    aria-label={`Remove ${title || "title"}`}
                    className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted hover:bg-muted-surface hover:text-bad"
                  >
                    <HIcon icon={Cancel01Icon} size={13} />
                  </button>
                )}
              </div>
            ))}
            {!locked && titles.length < 4 && (
              <button
                type="button"
                onClick={() => setTitles([...titles, ""])}
                className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-[13px] font-medium text-muted transition-colors duration-150 ease-out hover:border-accent hover:text-accent"
              >
                <HIcon icon={Add01Icon} size={14} />
                Add title
              </button>
            )}
          </div>
        </fieldset>
        <label className="block text-[13px] font-medium text-ink">
          Location ({plan.country.toUpperCase()})
          <input className={`${FIELD} mt-1.5`} value={location} onChange={(e) => setLocation(e.target.value)} disabled={locked} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-[13px] font-medium text-ink">
            Posted within
            <select
              className={`${FIELD} mt-1.5`}
              value={daysBack}
              onChange={(e) => setDaysBack(Number(e.target.value))}
              disabled={locked}
            >
              {[...new Set([...DAY_OPTIONS, plan.days_back])].sort((a, b) => a - b).map((days) => (
                <option key={days} value={days}>
                  {days} days
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[13px] font-medium text-ink">
            Target postings
            <input
              type="number"
              min={5}
              max={500}
              className={`${FIELD} mt-1.5`}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              disabled={locked}
            />
          </label>
        </div>
      </div>

      {!reviewed && (
        <div className="flex flex-col gap-3 border-t border-line bg-subtle/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-muted">
            The first title is searched first. Others are used if results are thin. Over 50 postings reads more pages.
          </p>
          <button type="submit" className={`${PRIMARY_BUTTON} w-full shrink-0 sm:w-auto`} disabled={!valid || busy}>
            <span>{edited ? "Run edited plan" : "Run this plan"}</span>
            <HIcon icon={ArrowRight01Icon} size={16} />
          </button>
        </div>
      )}
    </form>
  );
}

function describeEdit(edit: PlanEdit): string {
  const parts = [
    edit.titles && `titles: ${edit.titles.join("; ")}`,
    edit.location && `location: ${edit.location}`,
    edit.days_back && `last ${edit.days_back} days`,
    edit.target && `target ${edit.target} postings`,
  ].filter(Boolean);
  return parts.length ? `Edited the plan: ${parts.join("; ")}` : "Approved the plan";
}

// The server answers only when the run ends, so these steps advance on typical
// timings from live runs. The last step stays open until the answer arrives.
const PLAN_STEPS = [
  { after: 0, text: "Reading your request" },
  { after: 2, text: "Drafting a search plan" },
];
const SEARCH_STEPS = [
  { after: 0, text: "Searching live postings on Adzuna" },
  { after: 8, text: "Reading skills in parallel batches" },
  { after: 28, text: "Measuring pay and demand, writing the brief" },
];

function WorkingCard({ startedAt, searching }: { startedAt: number; searching: boolean }) {
  const steps = searching ? SEARCH_STEPS : PLAN_STEPS;
  const typicalSeconds = searching ? 45 : 5;
  const [elapsed, setElapsed] = useState(() => Math.max(0, (Date.now() - startedAt) / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed(Math.max(0, (Date.now() - startedAt) / 1000));
    }, 200);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  const current = steps.filter((step) => elapsed >= step.after).length - 1;
  const progress = Math.min(95, (elapsed / typicalSeconds) * 100);

  return (
    <div role="status" className="rounded-xl border border-run-line bg-run-soft/50 px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-medium text-ink">
          {searching ? "Scout is working on your brief" : "Scout is preparing a search plan"}
        </p>
        <span className="text-[13px] font-medium text-run tabular-nums">{elapsed.toFixed(0)}s</span>
      </div>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-run-line/60">
        <div className="h-full rounded-full bg-run transition-[width] duration-200 ease-linear" style={{ width: `${progress}%` }} />
      </div>
      <ol className="mt-3 space-y-1.5">
        {steps.map((step, index) => (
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
      <p className="mt-3 text-[12px] text-muted">
        {searching ? "A brief usually takes 30 to 60 seconds." : "You review the plan before any search runs."}
      </p>
    </div>
  );
}

function MessageView({
  message,
  busy,
  wasClarified,
  onAnswer,
  onReview,
}: {
  message: Message;
  busy: boolean;
  wasClarified: boolean;
  onAnswer: (answers: Record<string, string>) => void;
  onReview: (edit: PlanEdit) => void;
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
    case "plan":
      return (
        <AgentMessage at={message.at}>
          <PlanCard plan={message.plan} reviewed={message.reviewed} busy={busy} onReview={onReview} />
        </AgentMessage>
      );
    case "planReply":
      return <UserMessage at={message.at}>{describeEdit(message.edit)}</UserMessage>;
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
    case "error":
      // Shown above the chat box instead, see runNotice in App.tsx.
      return null;
  }
}

export default function Thread({
  session,
  onAnswer,
  onReview,
}: {
  session: Session;
  onAnswer: (answers: Record<string, string>) => void;
  onReview: (edit: PlanEdit) => void;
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
          <MessageView
            message={message}
            busy={busy}
            wasClarified={wasClarified}
            onAnswer={onAnswer}
            onReview={onReview}
          />
        </div>
      ))}
      {busy && (
        <AgentMessage at="Now">
          <WorkingCard
            startedAt={session.startedAt}
            searching={session.messages.some((m) => m.kind === "planReply")}
          />
        </AgentMessage>
      )}
    </div>
  );
}
