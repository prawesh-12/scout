import type { IconSvgElement } from "@hugeicons/react";
import {
  AlertCircleIcon,
  Calendar03Icon,
  Clock01Icon,
  DollarCircleIcon,
  FileSearchIcon,
  FileVerifiedIcon,
  FolderSearchIcon,
  HelpCircleIcon,
  Loading03Icon,
  Radar01Icon,
  TradeUpIcon,
  Wallet01Icon,
  WorkflowSquare06Icon,
} from "@hugeicons/core-free-icons";
import { useEffect, useState, type ReactNode } from "react";
import { latestBrief, type Session } from "./session";
import Timeline from "./Timeline";
import { HIcon, money, payBand, titleCase } from "./ui";

function Section({ title, icon, children }: { title: string; icon: IconSvgElement; children: ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4 last:border-b-0">
      <div className="mb-3 flex items-center gap-2">
        <HIcon icon={icon} size={15} className="text-muted" />
        <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function Row({ label, value, icon }: { label: string; value: string; icon: IconSvgElement }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-[13px]">
      <dt className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-muted">
        <HIcon icon={icon} size={14} className="text-muted/80" />
        <span>{label}</span>
      </dt>
      <dd className="text-right font-medium text-ink tabular-nums">{value}</dd>
    </div>
  );
}

function DurationRow({ session }: { session: Session }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (session.status !== "working") return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [session.status]);

  const end = session.finishedAt ?? (session.status === "working" ? now : session.startedAt);
  const seconds = Math.max(0, (end - session.startedAt) / 1000);
  if (seconds === 0 && session.status !== "working") return null;

  return <Row label="Elapsed" value={`${seconds.toFixed(1)}s`} icon={Clock01Icon} />;
}

function inspectorHeading(session: Session | null, hasBrief: boolean): {
  title: string;
  subtitle: string;
  icon: IconSvgElement;
} {
  if (!session) {
    return { title: "Research pipeline", subtitle: "6-stage market workflow", icon: Radar01Icon };
  }
  if (hasBrief) {
    const brief = latestBrief(session)!.brief;
    return {
      title: "Verified brief",
      subtitle: `${titleCase(brief.role)} · ${brief.location}`,
      icon: FileVerifiedIcon,
    };
  }
  switch (session.status) {
    case "working":
      return { title: "Active research", subtitle: "Querying Adzuna & extracting pay", icon: Loading03Icon };
    case "questions":
      return { title: "Scope clarification", subtitle: "Waiting for your answers", icon: HelpCircleIcon };
    case "plan":
      return { title: "Plan review", subtitle: "Waiting for your approval", icon: HelpCircleIcon };
    case "stopped":
      return { title: "Run stopped", subtitle: "No brief generated", icon: FolderSearchIcon };
    case "error":
      return { title: "Run error", subtitle: "Check API server & model quota", icon: AlertCircleIcon };
    default:
      return { title: "Research pipeline", subtitle: "6-stage market workflow", icon: Radar01Icon };
  }
}

export default function DetailsPanel({ session }: { session: Session | null }) {
  const brief = session ? latestBrief(session)?.brief : undefined;
  const pay = brief?.analysis.pay;
  const heading = inspectorHeading(session, Boolean(brief));

  return (
    <div className="flex h-full flex-col bg-sidebar/55">
      <div className="flex h-14 shrink-0 flex-col justify-center border-b border-line px-4">
        <p className="flex items-center gap-2 truncate text-[14px] font-semibold text-ink">
          <HIcon
            icon={heading.icon}
            size={15}
            className={session?.status === "working" ? "animate-spin text-run" : "text-muted"}
          />
          <span className="truncate">{heading.title}</span>
        </p>
        <p className="mt-0.5 truncate text-[13px] text-muted">{heading.subtitle}</p>
      </div>

      <div className="flex-1 overflow-y-auto">
        {brief && (
          <Section title="At a glance" icon={FileSearchIcon}>
            <dl className="divide-y divide-line/60">
              <Row label="Outlook" value={brief.outlook.rating} icon={TradeUpIcon} />
              <Row
                label="Median pay"
                value={pay ? money(pay.median, pay.currency) : "Not advertised"}
                icon={Wallet01Icon}
              />
              <Row label="Pay band" value={pay ? payBand(pay) : "Not available"} icon={DollarCircleIcon} />
              <Row label="Postings" value={String(brief.analysis.posting_count)} icon={FileSearchIcon} />
              <Row label="Last 7 days" value={String(brief.analysis.recent_count)} icon={Calendar03Icon} />
              {session && <DurationRow session={session} />}
            </dl>
          </Section>
        )}

        {!brief && session && (
          <Section title="Run telemetry" icon={Clock01Icon}>
            <dl className="divide-y divide-line/60">
              <Row
                label="Stage"
                value={
                  session.status === "working"
                    ? "Searching & analysing"
                    : session.status === "questions"
                      ? "Awaiting clarification"
                      : session.status === "plan"
                        ? "Awaiting plan approval"
                      : session.status === "stopped"
                        ? "Stopped early"
                        : "Failed"
                }
                icon={Radar01Icon}
              />
              <Row label="Source" value="Adzuna live API" icon={FileSearchIcon} />
              <DurationRow session={session} />
            </dl>
          </Section>
        )}

        <Section title="Agent pipeline" icon={WorkflowSquare06Icon}>
          <Timeline session={session} />
        </Section>
      </div>
    </div>
  );
}
