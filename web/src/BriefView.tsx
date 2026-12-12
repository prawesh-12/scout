import type { MarketBrief } from "./api";

const CONFIDENCE_COLOURS = {
  High: "bg-green-100 text-green-800",
  Medium: "bg-amber-100 text-amber-800",
  Low: "bg-slate-100 text-slate-700",
};

function download(name: string, text: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function BriefView({ brief, markdown }: { brief: MarketBrief; markdown: string }) {
  const { recommendation, outlook } = brief;
  return (
    <article className="mt-6 space-y-6">
      <header>
        <h2 className="text-xl font-semibold">
          {brief.role}, {brief.location}
        </h2>
        <p className="mt-2">{brief.summary}</p>
      </header>

      <section>
        <h3 className="font-semibold">Insights</h3>
        <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
          {brief.insights.map((insight) => (
            <li key={insight.finding} className="flex items-start gap-3 p-3">
              <span className="flex-1">{insight.finding}</span>
              <span className="text-sm text-slate-500">{insight.posting_count} postings</span>
              <span className={`rounded px-2 text-sm ${CONFIDENCE_COLOURS[insight.confidence]}`}>
                {insight.confidence}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="font-semibold">Recommendations</h3>
        <dl className="mt-2 grid grid-cols-[8rem_1fr] gap-y-1">
          <dt className="text-slate-500">Job title</dt>
          <dd>{recommendation.job_title}</dd>
          <dt className="text-slate-500">Salary band</dt>
          <dd>{recommendation.salary_band ?? "Not available"}</dd>
          <dt className="text-slate-500">Lead skills</dt>
          <dd>{recommendation.top_skills.join(", ") || "Not available"}</dd>
        </dl>
      </section>

      <section>
        <h3 className="font-semibold">Hiring outlook</h3>
        <p className="mt-2">
          <strong>{outlook.rating}</strong>: {outlook.reason}
        </p>
      </section>

      <section>
        <h3 className="font-semibold">Run notes</h3>
        <ul className="mt-2 list-disc pl-5 text-sm text-slate-600">
          {brief.run_notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>

      <div className="flex gap-2">
        <button
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          onClick={() => download("brief.json", JSON.stringify(brief, null, 2), "application/json")}
        >
          Download JSON
        </button>
        <button
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          onClick={() => download("brief.md", markdown, "text/markdown")}
        >
          Download Markdown
        </button>
      </div>
    </article>
  );
}
