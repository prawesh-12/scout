import type { IconSvgElement } from "@hugeicons/react";
import {
  Analytics01Icon,
  Cancel01Icon,
  File02Icon,
  HelpCircleIcon,
  Loading03Icon,
  Route01Icon,
  Search01Icon,
  SparklesIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import type { Session } from "./session";
import { HIcon, titleCase } from "./ui";

const BATCH_SIZE = 20;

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
    { icon: Route01Icon, title: "Approve plan", state: "pending", details: [] },
    { icon: Search01Icon, title: "Search Adzuna", state: "pending", details: [] },
    { icon: Analytics01Icon, title: "Analyse postings", state: "pending", details: [] },
    { icon: File02Icon, title: "Write brief", state: "pending", details: [] },
  ];

  const [read, clarify, plan, search, analyse, write] = steps;

  if (!session) {
    read.details = ["Role, location, and optional seniority"];
    clarify.details = ["Only triggered when scope is ambiguous"];
    plan.details = ["You approve or edit titles, place, dates, target"];
    search.details = ["Broadens automatically if results are thin"];
    analyse.details = ["Parallel batches extract skills; Python counts pay"];
    write.details = ["Insights with confidence, JSON, and Markdown"];
    return steps;
  }

  const asked = session.messages.some((m) => m.kind === "questions");
  const planned = session.messages.some((m) => m.kind === "plan");
  const approved = session.messages.some((m) => m.kind === "planReply");
  const briefMsg = session.messages.findLast((m) => m.kind === "brief");
  read.details =
    briefMsg?.kind === "brief"
      ? [`${titleCase(briefMsg.brief.role)} · ${briefMsg.brief.location}`]
      : [session.request];

  read.state = "done";
  clarify.state = asked ? "done" : "skipped";
  clarify.details = asked ? ["Your answers were added"] : ["Request was already clear"];
  plan.state = approved ? "done" : "pending";

  if (session.status === "questions") {
    clarify.state = "needs";
    clarify.details = ["Answer the prompt to continue"];
    return steps;
  }
  if (session.status === "plan") {
    plan.state = "needs";
    plan.details = ["Approve or edit the plan to continue"];
    return steps;
  }
  if (session.status === "working") {
    const current = approved ? search : planned ? plan : clarify;
    current.state = "running";
    current.details = approved ? ["Searching, then analysing and writing"] : ["Reading your request"];
    return steps;
  }
  if (session.status === "error") {
    const failed = approved ? search : read;
    failed.state = "stopped";
    failed.details = ["Run failed"];
    return steps;
  }

  search.details = session.searchNotes;
  if (session.status === "stopped") {
    const stop = session.messages.findLast((m) => m.kind === "stopped");
    const reason = stop?.kind === "stopped" ? stop.message : "";
    if (reason.startsWith("I still need") || !approved) {
      clarify.state = "stopped";
      clarify.details = [reason || "Not enough detail to search"];
    } else {
      search.state = "stopped";
    }
    return steps;
  }

  search.state = "done";
  analyse.state = "done";
  write.state = "done";
  if (briefMsg?.kind === "brief") {
    const { analysis, outlook } = briefMsg.brief;
    const batches = Math.ceil(analysis.posting_count / BATCH_SIZE);
    analyse.details = [`${analysis.posting_count} postings in ${batches} parallel ${batches === 1 ? "batch" : "batches"}`];
    write.details = [`Outlook: ${outlook.rating}`];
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
