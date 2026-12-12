import {
  Braces,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  FileText,
  Lightbulb,
  Link2,
  ListChecks,
  MapPin,
  Megaphone,
  Minus,
  TrendingDown,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import type { MarketBrief, NameCount } from "./api";
import { JsonView, MarkdownView } from "./DocView";
import { ConfidenceBadge, CopyButton, Panel, SECONDARY_BUTTON, SourceLinks, download, fileName, titleCase } from "./ui";

const TABS = ["Overview", "Insights", "Market", "Evidence", "JSON", "Markdown"] as const;
type Tab = (typeof TABS)[number];

const OUTLOOK = {
  Favourable: { bar: "border-l-good", text: "text-good", icon: TrendingUp },
  Competitive: { bar: "border-l-warn", text: "text-warn", icon: Minus },
  "Hard to fill": { bar: "border-l-bad", text: "text-bad", icon: TrendingDown },
};

function money(amount: number, currency: string) {
  return `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
}

// The model may start the reason in lower case
function sentence(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function percent(part: number, total: number) {
  return total ? Math.round((part / total) * 100) : 0;
}

function CountBars({ items, total, empty }: { items: NameCount[]; total: number; empty: string }) {
  if (!items.length) return <p className="text-[13px] text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.name}>
          <div className="flex justify-between gap-2 text-[13px]">
            <span className="truncate">{item.name}</span>
            <span className="shrink-0 font-mono text-xs text-muted">
              {item.count} of {total}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-surface">
            <div className="h-1.5 rounded-full bg-accent" style={{ width: `${percent(item.count, total)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// One figure in the key numbers row
function Figure({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0 border-line px-4 py-3">
      <p className="label">{label}</p>
      <p className="mt-1 truncate font-mono text-base font-medium sm:text-lg">{value}</p>
      <p className="mt-0.5 truncate text-xs text-muted">{detail}</p>
    </div>
  );
}

export default function BriefView({ brief, markdown }: { brief: MarketBrief; markdown: string }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const { analysis, recommendation, outlook, sources } = brief;
  const total = analysis.posting_count;
  const disclosed = analysis.pay?.source_ids.length ?? 0;
  const name = fileName(brief.role, brief.location);
  const rating = OUTLOOK[outlook.rating];
  const RatingIcon = rating.icon;

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-white">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <h2 className="truncate text-[17px] font-semibold">{titleCase(brief.role)}</h2>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden /> {brief.location}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3.5" aria-hidden /> Searched {analysis.search_date}
            </span>
          </p>
        </div>
        <div className="flex gap-1.5">
          <button className={SECONDARY_BUTTON} onClick={() => download(`${name}.json`, JSON.stringify(brief, null, 2), "application/json")}>
            <Braces className="size-4" aria-hidden /> JSON
          </button>
          <button className={SECONDARY_BUTTON} onClick={() => download(`${name}.md`, markdown, "text/markdown")}>
            <FileText className="size-4" aria-hidden /> Markdown
          </button>
        </div>
      </header>

      <div role="tablist" className="mt-2 flex gap-4 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-line px-4">
        {TABS.map((label) => (
          <button
            key={label}
            role="tab"
            aria-selected={tab === label}
            onClick={() => setTab(label)}
            className={`-mb-px h-9 shrink-0 border-b-2 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-accent ${
              tab === label ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-3 bg-surface/60 p-3">
        {tab === "Overview" && (
          <>
            <section className={`rounded-lg border border-l-4 border-line bg-white px-4 py-3 ${rating.bar}`}>
              <p className={`flex items-center gap-1.5 text-[15px] font-semibold ${rating.text}`}>
                <RatingIcon className="size-4" aria-hidden /> {outlook.rating} to hire
              </p>
              <p className="mt-1 text-[13px] leading-relaxed">{sentence(outlook.reason)}</p>
            </section>

            <section className="grid grid-cols-2 rounded-lg border border-line bg-white max-sm:[&>*:nth-child(-n+2)]:border-b max-sm:[&>*:nth-child(odd)]:border-r sm:grid-cols-4 sm:[&>*:not(:last-child)]:border-r">
              <Figure label="Median annual pay" value={analysis.pay ? money(analysis.pay.median, analysis.pay.currency) : "Not advertised"}
                detail={analysis.pay ? `From ${disclosed} advertised salaries` : "No posting showed pay"} />
              <Figure label="Postings analysed" value={String(total)}
                detail={total < analysis.target ? `Below the target of ${analysis.target}` : `Target was ${analysis.target}`} />
              <Figure label="Posted in the last 7 days" value={String(analysis.recent_count)}
                detail={`${percent(analysis.recent_count, total)}% of postings`} />
              <Figure label="Postings that show pay" value={`${percent(disclosed, total)}%`} detail={`${disclosed} of ${total}`} />
            </section>

            <Panel title="Summary for the hiring manager" icon={FileText} action={<CopyButton text={brief.summary} />}>
              <p className="text-[13px] leading-relaxed">{brief.summary}</p>
            </Panel>

            <Panel title="Post the job as" icon={Megaphone}>
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="label">Job title</dt>
                  <dd className="mt-1 font-medium">{titleCase(recommendation.job_title)}</dd>
                </div>
                <div>
                  <dt className="label">Salary band to advertise</dt>
                  <dd className="mt-1 font-mono font-medium">{recommendation.salary_band ?? "Not enough pay data"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="label">Lead the job description with</dt>
                  <dd className="mt-1.5">
                    {recommendation.top_skills.length ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {recommendation.top_skills.map((skill) => (
                          <li key={skill} className="rounded bg-accent-soft px-2 py-1 text-[13px] font-medium text-accent">
                            {skill}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[13px] text-muted">
                        No skill came up often enough in these postings. Ask the hiring manager for the must-haves.
                      </p>
                    )}
                  </dd>
                </div>
              </dl>
            </Panel>
          </>
        )}

        {tab === "Insights" && (
          <Panel title={`Insights (${brief.insights.length})`} icon={Lightbulb}>
            <ul className="-my-3 divide-y divide-line">
              {brief.insights.map((insight) => (
                <li key={insight.finding} className="py-3">
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <p className="text-[13px] leading-relaxed">{insight.finding}</p>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs text-muted">{insight.posting_count} postings</span>
                      <ConfidenceBadge level={insight.confidence} />
                    </div>
                  </div>
                  <details className="group mt-1.5">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-accent hover:underline">
                      <ChevronDown className="size-3.5 transition group-open:rotate-180" aria-hidden />
                      Show the {insight.source_ids.length} source postings
                    </summary>
                    <div className="mt-2">
                      <SourceLinks ids={insight.source_ids} sources={sources} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
              Confidence is Low below 5 postings, Medium from 5 to 19 and High from 20. It drops one level
              when the search ended below its target.
            </p>
          </Panel>
        )}

        {tab === "Market" && (
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel title="Most requested skills" icon={Wrench}>
              <CountBars items={analysis.top_skills} total={total} empty="No skill was named in more than one posting." />
            </Panel>
            <Panel title="Employers hiring most" icon={Building2}>
              <CountBars items={analysis.top_employers} total={total} empty="No employer was found." />
            </Panel>
          </div>
        )}

        {tab === "Evidence" && (
          <>
            <Panel title={`Source postings (${Object.keys(sources).length})`} icon={Link2}>
              <SourceLinks ids={Object.keys(sources)} sources={sources} />
            </Panel>
            <Panel title="How this brief was made" icon={ListChecks}>
              <ul className="space-y-1.5 text-[13px] text-muted">
                {brief.run_notes.map((note) => (
                  <li key={note} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {note}
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}

        {tab === "JSON" && <JsonView name={`${name}.json`} data={brief} />}
        {tab === "Markdown" && <MarkdownView name={`${name}.md`} text={markdown} />}
      </div>
    </div>
  );
}
