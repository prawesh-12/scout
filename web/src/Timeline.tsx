import type { IconSvgElement } from "@hugeicons/react";
import {
  Analytics01Icon,
  Cancel01Icon,
  File02Icon,
  HelpCircleIcon,
  Loading03Icon,
  Search01Icon,
  SparklesIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import type { Session } from "./session";
import { HIcon, titleCase } from "./ui";

type StepState = "pending" | "running" | "needs" | "done" | "skipped" | "stopped";
type Step = { icon: IconSvgElement; title: string; state: StepState; details: string[] };

const LABELS: Record<StepState, string> = {
  pending: "Waiting",
  running: "Now",
  needs: "Needs you",
  done: "Done",
  skipped: "Skipped",
  stopped: "Stopped",
};

const BADGES: Record<StepState, string> = {
  pending: "text-muted",
  running: "text-run font-medium",
  needs: "text-warn font-medium",
  done: "text-good font-medium",
  skipped: "text-muted",
  stopped: "text-bad font-medium",
};

const DOTS: Record<StepState, string> = {
  pending: "border-line bg-canvas text-muted",
  running: "border-run-line bg-run-soft text-run",
  needs: "border-warn-line bg-warn-soft text-warn",
  done: "border-ink bg-ink text-white",
  skipped: "border-line bg-subtle text-muted",
  stopped: "border-bad-line bg-bad-soft text-bad",
};

function buildSteps(session: Session | null): Step[] {
  const steps: Step[] = [
    { icon: SparklesIcon, title: "Read request", state: "pending", details: [] },
    { icon: HelpCircleIcon, title: "Clarify scope", state: "pending", details: [] },
    { icon: Search01Icon, title: "Search Adzuna", state: "pending", details: [] },
    { icon: Analytics01Icon, title: "Analyse postings", state: "pending", details: [] },
    { icon: File02Icon, title: "Write brief", state: "pending", details: [] },
  ];

  if (!session) {
    steps[0].details = ["Role, location, and optional seniority"];
    steps[1].details = ["Only triggered when scope is ambiguous"];
    steps[2].details = ["Broadens automatically if results are thin"];
    steps[3].details = ["Extracts pay, skills, and employer demand"];
    steps[4].details = ["Insights with confidence, JSON, and Markdown"];
    return steps;
  }

  const asked = session.messages.some((m) => m.kind === "questions");
  const answered = session.messages.some((m) => m.kind === "answers");
  const briefMsg = session.messages.findLast((m) => m.kind === "brief");
  steps[0].details =
    briefMsg?.kind === "brief"
      ? [`${titleCase(briefMsg.brief.role)} · ${briefMsg.brief.location}`]
      : [session.request];

  if (session.status === "working") {
    if (!answered) {
      steps[0].state = "done";
      steps[1].state = "skipped";
      steps[1].details = ["Checking clarity"];
      steps[2].state = "running";
      steps[2].details = ["Searching live postings and analysing"];
      return steps;
    }
    steps[0].state = "done";
    steps[1].state = "done";
    steps[2].state = "running";
    steps[2].details = ["Searching, then analysing and writing"];
    return steps;
  }

  if (session.status === "error") {
    const err = session.messages.findLast((m) => m.kind === "error");
    const detail = err?.kind === "error" ? err.text : "Run failed.";
    if (!answered) {
      steps[0].state = "stopped";
      steps[0].details = [detail];
      return steps;
    }
    steps[0].state = "done";
    steps[1].state = "done";
    steps[2].state = "stopped";
    steps[2].details = [detail];
    return steps;
  }

  steps[0].state = "done";
  if (session.status === "questions") {
    steps[1].state = "needs";
    steps[1].details = ["Answer the prompt to continue"];
    return steps;
  }
  steps[1].state = asked ? "done" : "skipped";
  steps[1].details = asked ? ["Your answers were added"] : ["Request was already clear"];
  steps[2].details = session.searchNotes;

  if (session.status === "stopped") {
    const stop = session.messages.findLast((m) => m.kind === "stopped");
    const reason = stop?.kind === "stopped" ? stop.message : "";
    if (reason.startsWith("I still need")) {
      steps[1].state = "stopped";
      steps[1].details = [reason];
    } else {
      steps[2].state = "stopped";
      steps[2].details = [...session.searchNotes, reason].filter(Boolean);
    }
    return steps;
  }

  const brief = briefMsg;
  steps[2].state = "done";
  steps[3].state = "done";
  steps[4].state = "done";
  if (brief?.kind === "brief") {
    const { analysis, outlook } = brief.brief;
    steps[3].details = [`${analysis.posting_count} unique postings analysed`];
    steps[4].details = [`Outlook: ${outlook.rating}`];
  }
  return steps;
}

export default function Timeline({ session }: { session: Session | null }) {
  const steps = buildSteps(session);
  return (
    <ol>
      {steps.map((step, index) => {
        const icon =
          step.state === "running"
            ? Loading03Icon
            : step.state === "done"
              ? Tick02Icon
              : step.state === "stopped"
                ? Cancel01Icon
                : step.icon;
        return (
          <li key={step.title} className="relative flex gap-3 pb-4 last:pb-0">
            {index < steps.length - 1 && (
              <span className="absolute top-6 bottom-0 left-3 w-px bg-line" aria-hidden />
            )}
            <span className={`relative grid size-6 shrink-0 place-items-center rounded-full border ${DOTS[step.state]}`}>
              <HIcon icon={icon} size={13} className={step.state === "running" ? "animate-spin" : ""} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[13px] font-semibold text-ink">{step.title}</p>
                <span className={`shrink-0 text-[13px] ${BADGES[step.state]}`}>{LABELS[step.state]}</span>
              </div>
              {step.details.map((detail) => (
                <p key={detail} className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  {detail}
                </p>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
