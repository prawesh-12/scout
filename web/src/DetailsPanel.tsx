import { Braces, Briefcase, Check, ChevronDown, Copy, FileText, Plus, Radar, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { latestBrief, type Session } from "./session";
import Timeline from "./Timeline";
import { IconTile, download, fileName } from "./ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group border-t border-neutral-200 py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-neutral-900">
        {title}
        <ChevronDown className="size-5 text-neutral-400 transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function QuickAction({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1.5 text-xs text-neutral-600 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-brand-600"
    >
      <span className="grid size-11 place-items-center rounded-full border border-neutral-200 bg-white transition hover:border-neutral-400">
        <Icon className="size-5 text-neutral-700" aria-hidden />
      </span>
      {label}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-neutral-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-neutral-900">{value}</dd>
    </div>
  );
}

export default function DetailsPanel({ session, onNew }: { session: Session | null; onNew: () => void }) {
  const [copied, setCopied] = useState(false);
  const message = session ? latestBrief(session) : null;

  if (!session) {
    return (
      <div className="px-5 py-6">
        <div className="flex items-center gap-4">
          <IconTile icon={Radar} size="xl" tone="ink" />
          <div>
            <p className="text-lg font-semibold text-neutral-900">How Scout works</p>
            <p className="text-sm text-neutral-500">A LangGraph agent over Adzuna jobs</p>
          </div>
        </div>
        <Section title="Agent steps">
          <Timeline session={null} />
        </Section>
      </div>
    );
  }

  const brief = message?.brief;
  const name = brief ? fileName(brief.role, brief.location) : "";
  const json = brief ? JSON.stringify(brief, null, 2) : "";
  const pay = brief?.analysis.pay;
  const disclosed = pay?.source_ids.length ?? 0;

  async function copyMarkdown() {
    if (!message) return;
    await navigator.clipboard.writeText(message.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="px-5 py-6">
      <div className="flex items-center gap-4">
        <IconTile icon={Briefcase} size="xl" tone="brand" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-neutral-900">{brief?.role ?? session.request}</p>
          <p className="truncate text-sm text-neutral-500">{brief ? brief.location : "Brief in progress"}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-4 gap-2">
        <QuickAction icon={Braces} label="JSON" disabled={!brief}
          onClick={() => download(`${name}.json`, json, "application/json")} />
        <QuickAction icon={FileText} label="Markdown" disabled={!message}
          onClick={() => message && download(`${name}.md`, message.markdown, "text/markdown")} />
        <QuickAction icon={copied ? Check : Copy} label={copied ? "Copied" : "Copy"} disabled={!message}
          onClick={copyMarkdown} />
        <QuickAction icon={Plus} label="New" onClick={onNew} />
      </div>

      <div className="mt-6">
        <Section title="Brief details">
          {brief ? (
            <dl className="space-y-4">
              <Row label="Hiring outlook" value={brief.outlook.rating} />
              <Row label="Postings analysed" value={`${brief.analysis.posting_count} (target ${brief.analysis.target})`} />
              <Row label="Posted in last 7 days" value={String(brief.analysis.recent_count)} />
              <Row label="Advertise pay" value={`${disclosed} of ${brief.analysis.posting_count}`} />
              <Row label="Salary band, middle 50%" value={brief.recommendation.salary_band ?? "Not available"} />
              <Row label="Searched on" value={brief.analysis.search_date} />
            </dl>
          ) : (
            <p className="text-sm text-neutral-500">Details appear when the brief is ready.</p>
          )}
        </Section>
        {brief && (
          <Section title="Lead skills">
            <div className="flex flex-wrap gap-2">
              {brief.recommendation.top_skills.map((skill) => (
                <span key={skill} className="rounded-lg bg-brand-50 px-2.5 py-1 text-sm font-medium text-brand-700">
                  {skill}
                </span>
              ))}
            </div>
          </Section>
        )}
        <Section title="Agent steps">
          <Timeline session={session} />
        </Section>
      </div>
    </div>
  );
}
