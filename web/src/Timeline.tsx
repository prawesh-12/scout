import {
  Check,
  FileText,
  LoaderCircle,
  MessageCircleQuestion,
  ScanSearch,
  Search,
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Session } from "./session";

type StepState = "pending" | "running" | "needs" | "done" | "skipped" | "stopped";
type Step = { icon: LucideIcon; title: string; state: StepState; details: string[] };

const LABELS: Record<StepState, string> = {
  pending: "Waiting",
  running: "Working",
  needs: "Needs you",
  done: "Done",
  skipped: "Skipped",
  stopped: "Stopped",
};
const BADGES: Record<StepState, string> = {
  pending: "text-neutral-400",
  running: "text-brand-700",
  needs: "text-amber-700",
  done: "text-neutral-500",
  skipped: "text-neutral-400",
  stopped: "text-red-700",
};
const DOTS: Record<StepState, string> = {
  pending: "border-neutral-200 bg-white text-neutral-400",
  running: "border-brand-600 bg-brand-50 text-brand-700",
  needs: "border-amber-400 bg-amber-50 text-amber-700",
  done: "border-ink bg-ink text-white",
  skipped: "border-neutral-200 bg-neutral-100 text-neutral-400",
  stopped: "border-red-300 bg-red-50 text-red-700",
};

// The five graph stages, described from what the session has seen so far
function buildSteps(session: Session | null): Step[] {
  const steps: Step[] = [
    { icon: Sparkles, title: "Read the request", state: "pending", details: [] },
    { icon: MessageCircleQuestion, title: "Clarify with you", state: "pending", details: [] },
    { icon: Search, title: "Search Adzuna", state: "pending", details: [] },
    { icon: ScanSearch, title: "Analyse postings", state: "pending", details: [] },
    { icon: FileText, title: "Write the brief", state: "pending", details: [] },
  ];
  if (!session) {
    steps[0].details = ["Role, location and optional details"];
    steps[1].details = ["Only when the role or place is unclear"];
    steps[2].details = ["Up to two broader searches if results are thin"];
    steps[3].details = ["Pay, skills and demand, in batches"];
    steps[4].details = ["Insights with confidence, JSON and Markdown"];
    return steps;
  }

  const asked = session.messages.some((m) => m.kind === "questions");
  const answered = session.messages.some((m) => m.kind === "answers");
  steps[0].details = [session.request];

  if (session.status === "working" || session.status === "error") {
    const failed = session.status === "error" ? "stopped" : "running";
    if (!answered) {
      steps[0].state = failed;
      return steps;
    }
    steps[0].state = "done";
    steps[1].state = "done";
    steps[2].state = failed;
    steps[2].details = ["Searching, then analysing and writing"];
    return steps;
  }

  steps[0].state = "done";
  if (session.status === "questions") {
    steps[1].state = "needs";
    steps[1].details = ["Answer the questions to continue"];
    return steps;
  }
  steps[1].state = asked ? "done" : "skipped";
  steps[1].details = asked ? ["Your answers were added to the request"] : ["The request was clear"];
  steps[2].details = session.searchNotes;

  if (session.status === "stopped") {
    const stoppedAtIntake = asked && session.searchNotes.length === 0;
    if (stoppedAtIntake) steps[1].state = "stopped";
    else steps[2].state = "stopped";
    return steps;
  }

  const brief = session.messages.findLast((m) => m.kind === "brief");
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
        const Icon =
          step.state === "running" ? LoaderCircle : step.state === "done" ? Check : step.state === "stopped" ? X : step.icon;
        return (
          <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0">
            {index < steps.length - 1 && (
              <span className="absolute top-12 bottom-1 left-6 w-px bg-neutral-200" aria-hidden />
            )}
            <span className={`relative grid size-12 shrink-0 place-items-center rounded-full border-2 ${DOTS[step.state]}`}>
              <Icon className={`size-5 ${step.state === "running" ? "animate-spin" : ""}`} aria-hidden />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold text-neutral-900">{step.title}</p>
                <span className={`eyebrow ${BADGES[step.state]}`}>{LABELS[step.state]}</span>
              </div>
              {step.details.map((detail) => (
                <p key={detail} className="mt-1 text-sm text-neutral-500">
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
