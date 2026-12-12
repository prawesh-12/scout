import {
  Briefcase,
  Building2,
  CalendarDays,
  ChevronDown,
  Clock,
  FileJson,
  FileText,
  Lightbulb,
  Link2,
  ListChecks,
  MapPin,
  MessageCircleQuestion,
  NotebookText,
  Percent,
  Target,
  TrendingUp,
  Wallet,
  Wrench,
} from "lucide-react";
import type { MarketBrief, NameCount } from "./api";
import { Card, ConfidenceBadge, SECONDARY_BUTTON, SourceLinks, StatCard } from "./ui";

const OUTLOOK_STYLES = {
  Favourable: "border-green-200 bg-green-50 text-green-900",
  Competitive: "border-amber-200 bg-amber-50 text-amber-900",
  "Hard to fill": "border-red-200 bg-red-50 text-red-900",
};

function download(name: string, text: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function money(amount: number, currency: string) {
  return `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
}

function CountBars({ items, total }: { items: NameCount[]; total: number }) {
  if (!items.length) return <p className="text-sm text-slate-500">None found.</p>;
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.name}>
          <div className="flex justify-between text-sm">
            <span className="font-medium text-slate-800">{item.name}</span>
            <span className="text-slate-500">
              {item.count} of {total}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-slate-100">
            <div
              className="h-2 rounded-full bg-brand-600"
              style={{ width: `${(item.count / total) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function BriefView({ brief, markdown }: { brief: MarketBrief; markdown: string }) {
  const { analysis, recommendation, outlook, sources } = brief;
  const total = analysis.posting_count;
  const disclosed = analysis.pay?.source_ids.length ?? 0;
  const questions = brief.run_notes.filter((note) => note.startsWith("Asked:"));
  const notes = brief.run_notes.filter((note) => !note.startsWith("Asked:"));
  const slug = `${brief.role}-${brief.location}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <article className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-brand-700">Market brief</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">{brief.role}</h2>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" aria-hidden /> {brief.location}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-4" aria-hidden /> Searched {analysis.search_date}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className={SECONDARY_BUTTON}
            onClick={() => download(`${slug}.json`, JSON.stringify(brief, null, 2), "application/json")}
          >
            <FileJson className="size-4" aria-hidden /> Download JSON
          </button>
          <button
            className={SECONDARY_BUTTON}
            onClick={() => download(`${slug}.md`, markdown, "text/markdown")}
          >
            <FileText className="size-4" aria-hidden /> Download Markdown
          </button>
        </div>
      </header>

      <div className={`rounded-xl border p-5 ${OUTLOOK_STYLES[outlook.rating]}`}>
        <p className="flex items-center gap-2 text-sm font-medium">
          <TrendingUp className="size-4" aria-hidden /> Hiring outlook
        </p>
        <p className="mt-1 text-xl font-bold">{outlook.rating}</p>
        <p className="mt-1 text-sm">{outlook.reason}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Briefcase} label="Postings analysed" value={String(total)}
          detail={total < analysis.target ? `Below the target of ${analysis.target}` : `Target was ${analysis.target}`} />
        <StatCard icon={Clock} label="Posted in last 7 days" value={String(analysis.recent_count)}
          detail={`${Math.round((analysis.recent_count / total) * 100)}% of postings`} />
        <StatCard icon={Percent} label="Advertise pay" value={`${Math.round((disclosed / total) * 100)}%`}
          detail={`${disclosed} of ${total} postings`} />
        <StatCard icon={Wallet} label="Median annual pay"
          value={analysis.pay ? money(analysis.pay.median, analysis.pay.currency) : "Not available"}
          detail={recommendation.salary_band ? `Middle 50%: ${recommendation.salary_band}` : "No posting advertised pay"} />
      </div>

      <Card title="Summary" icon={NotebookText}>
        <p className="leading-relaxed text-slate-700">{brief.summary}</p>
      </Card>

      <Card title="Insights" icon={Lightbulb}>
        <ul className="divide-y divide-slate-100">
          {brief.insights.map((insight) => (
            <li key={insight.finding} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <p className="text-slate-800">{insight.finding}</p>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-slate-500">{insight.posting_count} postings</span>
                  <ConfidenceBadge level={insight.confidence} />
                </div>
              </div>
              <details className="group mt-2">
                <summary className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                  <ChevronDown className="size-3.5 transition group-open:rotate-180" aria-hidden />
                  Evidence
                </summary>
                <div className="mt-2">
                  <SourceLinks ids={insight.source_ids} sources={sources} />
                </div>
              </details>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-slate-500">
          Confidence: Low below 5 postings, Medium 5 to 19, High 20 or more. One level lower when
          the search ended below its target.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recommendations" icon={Target}>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-slate-500">Job title</dt>
              <dd className="mt-1 font-semibold text-slate-900">{recommendation.job_title}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Salary band (middle 50%)</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {recommendation.salary_band ?? "Not available"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Lead the job description with</dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {recommendation.top_skills.map((skill) => (
                  <span key={skill} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                    {skill}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </Card>
        <Card title="Most requested skills" icon={Wrench}>
          <CountBars items={analysis.top_skills} total={total} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Top hiring employers" icon={Building2}>
          <CountBars items={analysis.top_employers} total={total} />
        </Card>
        <Card title="Questions asked" icon={MessageCircleQuestion}>
          {questions.length ? (
            <ul className="space-y-3 text-sm">
              {questions.map((note) => {
                const [question, answer] = note.replace("Asked: ", "").split(" Answer: ");
                return (
                  <li key={note}>
                    <p className="text-slate-500">{question}</p>
                    <p className="font-medium text-slate-900">{answer}</p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">The request was clear, so no questions were needed.</p>
          )}
        </Card>
      </div>

      <Card title="Run notes" icon={ListChecks}>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </Card>

      <Card title={`Source postings (${Object.keys(sources).length})`} icon={Link2}>
        <SourceLinks ids={Object.keys(sources)} sources={sources} />
      </Card>
    </article>
  );
}
