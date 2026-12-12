import {
  Braces,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  FileText,
  Lightbulb,
  Link2,
  ListChecks,
  MapPin,
  Percent,
  Target,
  TrendingUp,
  Wallet,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import type { MarketBrief, NameCount } from "./api";
import {
  ConfidenceBadge,
  IconTile,
  Panel,
  SECONDARY_BUTTON,
  SourceLinks,
  Stat,
  download,
  fileName,
} from "./ui";

const TABS = ["Overview", "Insights", "Market", "Sources", "JSON", "Markdown"] as const;
type Tab = (typeof TABS)[number];

const OUTLOOK = {
  Favourable: { style: "border-green-200 bg-green-50 text-green-900", tone: "brand" as const },
  Competitive: { style: "border-amber-200 bg-amber-50 text-amber-900", tone: "amber" as const },
  "Hard to fill": { style: "border-red-200 bg-red-50 text-red-900", tone: "red" as const },
};

function money(amount: number, currency: string) {
  return `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
}

function CountBars({ items, total }: { items: NameCount[]; total: number }) {
  if (!items.length) return <p className="text-sm text-neutral-500">None found.</p>;
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.name}>
          <div className="flex justify-between text-sm">
            <span className="font-medium text-neutral-800">{item.name}</span>
            <span className="font-mono text-xs text-neutral-500">
              {item.count} / {total}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-neutral-100">
            <div className="h-2 rounded-full bg-brand-600" style={{ width: `${(item.count / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function RawView({ text, name, type }: { text: string; name: string; type: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 px-4 py-2">
        <span className="font-mono text-xs text-neutral-500">{name}</span>
        <div className="flex gap-2">
          <button className={SECONDARY_BUTTON} onClick={copy}>
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button className={SECONDARY_BUTTON} onClick={() => download(name, text, type)}>
            <Download className="size-4" aria-hidden /> Download
          </button>
        </div>
      </div>
      <pre className="max-h-[32rem] overflow-auto bg-neutral-50 p-4 font-mono text-xs leading-relaxed text-neutral-800">
        {text}
      </pre>
    </div>
  );
}

export default function BriefView({ brief, markdown }: { brief: MarketBrief; markdown: string }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const { analysis, recommendation, outlook, sources } = brief;
  const total = analysis.posting_count;
  const disclosed = analysis.pay?.source_ids.length ?? 0;
  const name = fileName(brief.role, brief.location);
  const json = JSON.stringify(brief, null, 2);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <IconTile icon={Briefcase} size="lg" tone="ink" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold text-neutral-900">{brief.role}</h2>
          <p className="flex items-center gap-1 text-sm text-neutral-500">
            <MapPin className="size-4" aria-hidden /> {brief.location} · searched {analysis.search_date}
          </p>
        </div>
      </div>

      <div role="tablist" className="flex flex-wrap gap-1 rounded-xl bg-neutral-200/60 p-1">
        {TABS.map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={`min-h-9 rounded-lg px-3 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-brand-600 ${
              tab === name ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="space-y-4">
          <div className={`flex items-start gap-4 rounded-2xl border p-5 ${OUTLOOK[outlook.rating].style}`}>
            <IconTile icon={TrendingUp} size="lg" tone={OUTLOOK[outlook.rating].tone} />
            <div>
              <p className="eyebrow">Hiring outlook</p>
              <p className="mt-1 text-2xl font-bold">{outlook.rating}</p>
              <p className="mt-1 text-sm">{outlook.reason}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat icon={Briefcase} label="Postings analysed" value={String(total)}
              detail={total < analysis.target ? `Below the target of ${analysis.target}` : `Target was ${analysis.target}`} />
            <Stat icon={Clock} label="Last 7 days" value={String(analysis.recent_count)}
              detail={`${Math.round((analysis.recent_count / total) * 100)}% of postings are recent`} />
            <Stat icon={Percent} label="Advertise pay" value={`${Math.round((disclosed / total) * 100)}%`}
              detail={`${disclosed} of ${total} postings`} />
            <Stat icon={Wallet} label="Median annual pay"
              value={analysis.pay ? money(analysis.pay.median, analysis.pay.currency) : "Not available"}
              detail={recommendation.salary_band ? `Middle 50%: ${recommendation.salary_band}` : "No posting advertised pay"} />
          </div>
          <Panel title="Summary" icon={FileText}>
            <p className="leading-relaxed text-neutral-700">{brief.summary}</p>
          </Panel>
          <Panel title="Recommendations" icon={Target}>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="eyebrow">Job title</dt>
                <dd className="mt-1 text-base font-semibold text-neutral-900">{recommendation.job_title}</dd>
              </div>
              <div>
                <dt className="eyebrow">Salary band, middle 50%</dt>
                <dd className="mt-1 text-base font-semibold text-neutral-900">
                  {recommendation.salary_band ?? "Not available"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="eyebrow">Lead the job description with</dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {recommendation.top_skills.map((skill) => (
                    <span key={skill} className="rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700">
                      {skill}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          </Panel>
        </div>
      )}

      {tab === "Insights" && (
        <Panel title={`Insights (${brief.insights.length})`} icon={Lightbulb}>
          <ul className="divide-y divide-neutral-100">
            {brief.insights.map((insight) => (
              <li key={insight.finding} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <p className="text-neutral-800">{insight.finding}</p>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs text-neutral-500">{insight.posting_count} postings</span>
                    <ConfidenceBadge level={insight.confidence} />
                  </div>
                </div>
                <details className="group mt-2">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                    <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden />
                    Show evidence
                  </summary>
                  <div className="mt-3">
                    <SourceLinks ids={insight.source_ids} sources={sources} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-lg bg-neutral-50 p-3 text-xs text-neutral-500">
            Confidence: Low below 5 postings, Medium 5 to 19, High 20 or more. One level lower when
            the search ended below its target.
          </p>
        </Panel>
      )}

      {tab === "Market" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Most requested skills" icon={Wrench}>
            <CountBars items={analysis.top_skills} total={total} />
          </Panel>
          <Panel title="Top hiring employers" icon={Building2}>
            <CountBars items={analysis.top_employers} total={total} />
          </Panel>
          <div className="lg:col-span-2">
            <Panel title="Run notes" icon={ListChecks}>
              <ul className="space-y-2 text-sm text-neutral-600">
                {brief.run_notes.map((note) => (
                  <li key={note} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-neutral-400" aria-hidden />
                    {note}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>
      )}

      {tab === "Sources" && (
        <Panel title={`Source postings (${Object.keys(sources).length})`} icon={Link2}>
          <SourceLinks ids={Object.keys(sources)} sources={sources} />
        </Panel>
      )}

      {tab === "JSON" && <RawView text={json} name={`${name}.json`} type="application/json" />}
      {tab === "Markdown" && <RawView text={markdown} name={`${name}.md`} type="text/markdown" />}

      <div className="flex flex-wrap gap-2 pt-1">
        <button className={SECONDARY_BUTTON} onClick={() => download(`${name}.json`, json, "application/json")}>
          <Braces className="size-4" aria-hidden /> Download JSON
        </button>
        <button className={SECONDARY_BUTTON} onClick={() => download(`${name}.md`, markdown, "text/markdown")}>
          <FileText className="size-4" aria-hidden /> Download Markdown
        </button>
      </div>
    </div>
  );
}
