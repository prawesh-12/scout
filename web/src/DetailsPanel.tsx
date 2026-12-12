import type { ReactNode } from "react";
import { latestBrief, type Session } from "./session";
import Timeline from "./Timeline";
import { titleCase } from "./ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4 last:border-b-0">
      <h3 className="mb-3 text-[13px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 py-1 text-[13px]">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-mono">{value}</dd>
    </div>
  );
}

// The right column: the key numbers to quote while reading, then the agent's steps
export default function DetailsPanel({ session }: { session: Session | null }) {
  const brief = session ? latestBrief(session)?.brief : undefined;
  const pay = brief?.analysis.pay;

  return (
    <div>
      <div className="flex h-14 flex-col justify-center border-b border-line px-4">
        <p className="truncate text-[13px] font-semibold">{brief ? titleCase(brief.role) : session ? session.request : "How Scout works"}</p>
        <p className="truncate text-xs text-muted">{brief ? brief.location : session ? "Brief in progress" : "A LangGraph agent over Adzuna jobs"}</p>
      </div>
      {brief && (
        <Section title="At a glance">
          <dl>
            <Row label="Outlook" value={brief.outlook.rating} />
            <Row label="Median pay" value={pay ? `${pay.currency} ${Math.round(pay.median).toLocaleString("en-US")}` : "Not advertised"} />
            <Row label="Pay band" value={brief.recommendation.salary_band ?? "Not available"} />
            <Row label="Postings" value={String(brief.analysis.posting_count)} />
            <Row label="Last 7 days" value={String(brief.analysis.recent_count)} />
          </dl>
        </Section>
      )}
      <Section title="Agent steps">
        <Timeline session={session} />
      </Section>
    </div>
  );
}
