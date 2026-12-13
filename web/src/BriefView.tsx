import type { IconSvgElement } from "@hugeicons/react";
import {
  Analytics01Icon,
  Analytics02Icon,
  ArrowDown01Icon,
  Briefcase01Icon,
  Building03Icon,
  BulbIcon,
  Calendar03Icon,
  CheckListIcon,
  Clock01Icon,
  CodeSquareIcon,
  DashboardSquare01Icon,
  DollarCircleIcon,
  File02Icon,
  FileSearchIcon,
  FileVerifiedIcon,
  HelpCircleIcon,
  Link01Icon,
  Location01Icon,
  Megaphone01Icon,
  MoneyBag02Icon,
  Note01Icon,
  PercentCircleIcon,
  Search01Icon,
  SourceCodeIcon,
  SparklesIcon,
  Tick02Icon,
  Wallet01Icon,
  WorkflowSquare06Icon,
  Wrench01Icon,
} from "@hugeicons/core-free-icons";
import { Fragment, useState } from "react";
import type { Insight, MarketBrief, NameCount } from "./api";
import { JsonView, MarkdownView } from "./DocView";
import {
  ConfidenceIndicator,
  CopyButton,
  GHOST_BUTTON,
  HIcon,
  SourceLinks,
  download,
  fileName,
  titleCase,
} from "./ui";

const TABS = [
  { id: "Overview", label: "Overview", icon: DashboardSquare01Icon },
  { id: "Insights", label: "Insights", icon: BulbIcon },
  { id: "Market", label: "Market", icon: Analytics02Icon },
  { id: "Evidence", label: "Evidence", icon: WorkflowSquare06Icon },
  { id: "JSON", label: "brief.json", icon: SourceCodeIcon },
  { id: "Markdown", label: "brief.md", icon: File02Icon },
] as const;
type Tab = (typeof TABS)[number]["id"];

const CONFIDENCE_FILTERS = ["All", "High", "Medium", "Low"] as const;
type ConfidenceFilter = (typeof CONFIDENCE_FILTERS)[number];

const OUTLOOK: Record<MarketBrief["outlook"]["rating"], { text: string; dot: string; card: string }> = {
  Favourable: { text: "text-good", dot: "bg-good", card: "border-good-line bg-good-soft" },
  Competitive: { text: "text-warn", dot: "bg-warn", card: "border-warn-line bg-warn-soft" },
  "Hard to fill": { text: "text-bad", dot: "bg-bad", card: "border-bad-line bg-bad-soft" },
};

type Pay = NonNullable<MarketBrief["analysis"]["pay"]>;

function money(amount: number, currency: string) {
  return `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
}

/** "INR 900,000" for one value, "INR 1,100,000 – 1,600,000" for a range. */
function payBand(pay: Pay) {
  if (Math.round(pay.p25) === Math.round(pay.p75)) return money(pay.p25, pay.currency);
  return `${money(pay.p25, pay.currency)} – ${Math.round(pay.p75).toLocaleString("en-US")}`;
}

function salaries(count: number) {
  return `${count} ${count === 1 ? "salary" : "salaries"}`;
}

function sentence(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function percent(part: number, total: number) {
  return total ? Math.round((part / total) * 100) : 0;
}

function Figure({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: IconSvgElement;
}) {
  return (
    <div className="min-w-0 py-3.5 pr-4 sm:px-4 sm:first:pl-0 sm:last:pr-0">
      <div className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
        <HIcon icon={icon} size={15} className="text-muted/80" />
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-1 truncate text-[20px] font-semibold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-0.5 truncate text-[13px] text-muted">{detail}</p>
    </div>
  );
}

function PayRangeBar({ pay }: { pay: Pay }) {
  const span = Math.max(pay.p75 - pay.p25, 1);
  const medianPct = Math.min(100, Math.max(0, ((pay.median - pay.p25) / span) * 100));
  const markerLeft = 10 + medianPct * 0.8;

  return (
    <section className="border-t border-line pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <HIcon icon={DollarCircleIcon} size={15} className="text-muted" />
          <h4 className="text-[13px] font-semibold text-ink">Advertised pay spread</h4>
        </div>
        <span className="text-[13px] text-muted tabular-nums">{salaries(pay.source_ids.length)}</span>
      </div>

      {pay.source_ids.length < 2 || Math.round(pay.p25) === Math.round(pay.p75) ? (
        <p className="mt-2.5 rounded-lg bg-subtle px-3 py-2.5 text-[13px] leading-relaxed text-muted">
          {pay.source_ids.length === 1 ? "The only advertised salary is" : "Every advertised salary is"}{" "}
          <span className="font-semibold text-ink tabular-nums">{money(pay.median, pay.currency)}</span>, so
          there is no spread to show yet.
        </p>
      ) : (
        <div className="mt-3">
          <div className="relative h-2 w-full rounded-full bg-subtle">
            <div className="absolute inset-y-0 left-[10%] right-[10%] rounded-full bg-accent-bright/25" />
            <span className="absolute top-1/2 left-[10%] h-3.5 w-0.5 -translate-y-1/2 rounded-full bg-line-strong" aria-hidden />
            <span className="absolute top-1/2 right-[10%] h-3.5 w-0.5 -translate-y-1/2 rounded-full bg-line-strong" aria-hidden />
            <div
              className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-accent-bright shadow-xs"
              style={{ left: `${markerLeft}%` }}
              title={`Median: ${money(pay.median, pay.currency)}`}
            />
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-[13px]">
            <div>
              <p className="text-muted">P25</p>
              <p className="mt-0.5 font-semibold text-ink tabular-nums">{money(pay.p25, pay.currency)}</p>
            </div>
            <div className="text-center">
              <p className="font-medium text-accent">Median</p>
              <p className="mt-0.5 font-semibold text-ink tabular-nums">{money(pay.median, pay.currency)}</p>
            </div>
            <div className="text-right">
              <p className="text-muted">P75</p>
              <p className="mt-0.5 font-semibold text-ink tabular-nums">{money(pay.p75, pay.currency)}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function InteractiveCountBars({
  title,
  icon,
  items,
  total,
  sources,
  empty,
  accentClass,
  trackClass,
}: {
  title: string;
  icon: IconSvgElement;
  items: NameCount[];
  total: number;
  sources: Record<string, string>;
  empty: string;
  accentClass: string;
  trackClass: string;
}) {
  const [openItem, setOpenItem] = useState<string | null>(null);
  const maxCount = Math.max(...items.map((i) => i.count), 1);

  return (
    <div className="min-w-0 py-5 lg:first:pr-6 lg:last:pl-6">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <HIcon icon={icon} size={16} className="text-muted" />
          <h3 className="truncate text-[14px] font-semibold text-ink">{title}</h3>
        </div>
        {items.length > 0 && (
          <span className="shrink-0 text-[13px] text-muted tabular-nums">Share of {total}</span>
        )}
      </div>

      {!items.length ? (
        <p className="text-[13px] text-muted">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item, idx) => {
            const pct = percent(item.count, total);
            const relWidth = Math.max(Math.round((item.count / maxCount) * 100), 6);
            const isOpen = openItem === item.name;
            return (
              <li key={item.name} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setOpenItem(isOpen ? null : item.name)}
                  aria-expanded={isOpen}
                  className={`group relative block w-full overflow-hidden rounded-lg border text-left transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-accent ${
                    isOpen ? "border-line-strong bg-subtle/40" : "border-line/80 bg-canvas hover:border-line-strong"
                  }`}
                >
                  <div
                    className={`pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-300 ease-out ${trackClass}`}
                    style={{ width: `${relWidth}%` }}
                    aria-hidden
                  />
                  <div className="relative flex items-center justify-between gap-3 px-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="w-4 shrink-0 text-[13px] font-medium text-muted tabular-nums">{idx + 1}</span>
                      <span className="truncate text-[14px] font-medium text-ink group-hover:text-accent">
                        {item.name}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2.5 text-[13px] tabular-nums">
                      <span className="font-semibold text-ink">{item.count}</span>
                      <span className={`font-medium ${accentClass}`}>{pct}%</span>
                      <HIcon
                        icon={ArrowDown01Icon}
                        size={14}
                        className={`text-muted transition-transform duration-150 ease-out ${isOpen ? "rotate-180 text-ink" : ""}`}
                      />
                    </span>
                  </div>
                </button>
                {isOpen && item.source_ids.length > 0 && (
                  <div className="mt-2 rounded-lg bg-subtle/60 px-3 py-2.5">
                    <p className="mb-1.5 text-[13px] text-muted">
                      Mentioned in {item.source_ids.length} {item.source_ids.length === 1 ? "posting" : "postings"}
                    </p>
                    <SourceLinks ids={item.source_ids} sources={sources} limit={10} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function InsightRow({ insight, sources }: { insight: Insight; sources: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="py-3.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <p className="max-w-[65ch] text-[14px] leading-relaxed text-ink">{sentence(insight.finding)}</p>
        <div className="flex shrink-0 flex-wrap items-center gap-3.5">
          <ConfidenceIndicator level={insight.confidence} />
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            className="inline-flex items-center gap-1 rounded-md bg-subtle px-2 py-0.5 text-[13px] font-medium text-muted tabular-nums transition-colors duration-150 ease-out hover:bg-muted-surface hover:text-ink"
          >
            <span>{insight.source_ids.length} sources</span>
            <HIcon
              icon={ArrowDown01Icon}
              size={13}
              className={`transition-transform duration-150 ease-out ${open ? "rotate-180 text-ink" : ""}`}
            />
          </button>
        </div>
      </div>
      {open && (
        <div className="mt-3 rounded-lg bg-subtle/50 p-3">
          <SourceLinks ids={insight.source_ids} sources={sources} />
        </div>
      )}
    </li>
  );
}

function ExecutionFlow({ brief, wasClarified }: { brief: MarketBrief; wasClarified: boolean }) {
  const { analysis, outlook } = brief;
  const [selectedStep, setSelectedStep] = useState(2);

  const nodes = [
    {
      step: "Step 1",
      title: "Parse",
      detail: titleCase(brief.role),
      icon: SparklesIcon,
      border: "border-good-line",
      badge: "text-good",
      summary: `Extracted target role "${titleCase(brief.role)}" and location "${brief.location}".`,
    },
    {
      step: "Step 2",
      title: "Clarify",
      detail: wasClarified ? "Answered" : "Clear",
      icon: HelpCircleIcon,
      border: wasClarified ? "border-good-line" : "border-line",
      badge: wasClarified ? "text-good" : "text-muted",
      summary: wasClarified
        ? "Scout paused to ask clarifying questions and folded your answers into the search query."
        : "The initial request had enough role and location detail to search directly.",
    },
    {
      step: "Step 3",
      title: "Search",
      detail: `${analysis.posting_count} postings`,
      icon: Search01Icon,
      border: "border-good-line",
      badge: "text-good",
      summary: `Retrieved ${analysis.posting_count} unique live postings from Adzuna (target threshold: ${analysis.target}).`,
    },
    {
      step: "Step 4",
      title: "Analyse",
      detail: `${analysis.top_skills.length} skills, ${analysis.pay ? `${analysis.pay.source_ids.length} pay` : "no pay"}`,
      icon: Analytics01Icon,
      border: "border-good-line",
      badge: "text-good",
      summary: `Analysed employer frequency, ${analysis.top_skills.length} recurring skills, and ${analysis.pay ? analysis.pay.source_ids.length : 0} explicit salary figures.`,
    },
    {
      step: "Step 5",
      title: "Brief",
      detail: outlook.rating,
      icon: FileVerifiedIcon,
      border: "border-accent/35",
      badge: "text-accent",
      summary: `Compiled ${brief.insights.length} evidence-backed insights with "${outlook.rating}" hiring outlook.`,
    },
  ];

  const activeNode = nodes[selectedStep];

  return (
    <section className="border-b border-line py-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HIcon icon={WorkflowSquare06Icon} size={17} className="text-muted" />
          <h3 className="text-[14px] font-semibold text-ink">Execution flow</h3>
        </div>
        <span className="text-[13px] text-muted">Click any stage to inspect</span>
      </div>

      <div className="rounded-xl bg-subtle/60 bg-[radial-gradient(#dcdcd4_1px,transparent_1px)] [background-size:16px_16px] p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-0">
          {nodes.map((node, index) => {
            const isSelected = selectedStep === index;
            return (
              <Fragment key={node.step}>
                <button
                  type="button"
                  onClick={() => setSelectedStep(index)}
                  className={`min-w-0 flex-1 rounded-lg border bg-canvas px-3 py-2.5 text-left transition-[box-shadow,border-color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-accent ${
                    node.border
                  } ${isSelected ? "ring-2 ring-ink/15 shadow-2xs" : "hover:border-line-strong"}`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`text-[13px] font-medium ${node.badge}`}>{node.step}</span>
                    <HIcon icon={node.icon} size={14} className={node.badge} />
                  </div>
                  <p className="mt-1 truncate text-[14px] font-semibold text-ink">{node.title}</p>
                  <p className="mt-0.5 truncate text-[13px] text-muted">{node.detail}</p>
                </button>
                {index < nodes.length - 1 && (
                  <div className="hidden w-4 shrink-0 items-center sm:flex" aria-hidden>
                    <span className="h-px w-full bg-line-strong" />
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>

        <p className="mt-3 flex items-start gap-2 px-0.5 text-[13px] text-muted">
          <HIcon icon={activeNode.icon} size={15} className={`mt-0.5 ${activeNode.badge}`} />
          <span>
            <strong className="font-semibold text-ink">{activeNode.title}:</strong> {activeNode.summary}
          </span>
        </p>
      </div>
    </section>
  );
}

export default function BriefView({
  brief,
  markdown,
  wasClarified = false,
}: {
  brief: MarketBrief;
  markdown: string;
  wasClarified?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [confidenceFilter, setConfidenceFilter] = useState<ConfidenceFilter>("All");
  const [copiedSkill, setCopiedSkill] = useState<string | null>(null);
  const [sourceQuery, setSourceQuery] = useState("");
  const { analysis, recommendation, outlook, sources } = brief;
  const total = analysis.posting_count;
  const disclosed = analysis.pay?.source_ids.length ?? 0;
  const name = fileName(brief.role, brief.location);
  const rating = OUTLOOK[outlook.rating];

  const skillCounts = new Map(analysis.top_skills.map((s) => [s.name.toLowerCase(), s.count]));

  const filteredInsights: Insight[] =
    confidenceFilter === "All"
      ? brief.insights
      : brief.insights.filter((insight) => insight.confidence === confidenceFilter);

  const countByConfidence: Record<ConfidenceFilter, number> = {
    All: brief.insights.length,
    High: brief.insights.filter((i) => i.confidence === "High").length,
    Medium: brief.insights.filter((i) => i.confidence === "Medium").length,
    Low: brief.insights.filter((i) => i.confidence === "Low").length,
  };

  const allSourceIds = Object.keys(sources);
  const filteredSourceIds = sourceQuery.trim()
    ? allSourceIds.filter((id) => id.toLowerCase().includes(sourceQuery.trim().toLowerCase()))
    : allSourceIds;

  const topSkill = analysis.top_skills[0];
  const topEmployer = analysis.top_employers[0];

  async function copySkill(skill: string) {
    await navigator.clipboard.writeText(skill);
    setCopiedSkill(skill);
    window.setTimeout(() => setCopiedSkill(null), 1200);
  }

  return (
    <article className="min-w-0 w-full bg-canvas">
      <div className="sticky -top-6 z-10 bg-canvas pt-2">
        <header className="flex flex-wrap items-start justify-between gap-3 pb-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-[22px] font-semibold tracking-[-0.02em] text-ink">{titleCase(brief.role)}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <HIcon icon={Location01Icon} size={14} />
                {brief.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <HIcon icon={Calendar03Icon} size={14} />
                Searched {analysis.search_date}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              className={GHOST_BUTTON}
              onClick={() => download(`${name}.json`, JSON.stringify(brief, null, 2), "application/json")}
            >
              <HIcon icon={CodeSquareIcon} size={15} className="text-muted" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              className={GHOST_BUTTON}
              onClick={() => download(`${name}.md`, markdown, "text/markdown")}
            >
              <HIcon icon={File02Icon} size={15} className="text-muted" />
              <span>Markdown</span>
            </button>
          </div>
        </header>

        <div
          role="tablist"
          aria-label="Brief sections"
          className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none]"
        >
          {TABS.map(({ id, label, icon }) => {
            const active = tab === id;
            const display = id === "Insights" ? `${label} (${brief.insights.length})` : label;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`-mb-px inline-flex h-10 shrink-0 items-center gap-1.5 border-b-2 text-[14px] font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-accent ${
                  active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <HIcon icon={icon} size={15} className={active ? "text-ink" : "text-muted"} />
                <span>{display}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-w-0">
        {tab === "Overview" && (
          <div>
            <section className="grid grid-cols-2 border-b border-line max-sm:[&>*:nth-child(-n+2)]:border-b max-sm:[&>*:nth-child(odd)]:border-r sm:grid-cols-4 sm:[&>*:not(:last-child)]:border-r [&>*]:border-line">
              <Figure
                label="Median pay"
                value={analysis.pay ? money(analysis.pay.median, analysis.pay.currency) : "Not advertised"}
                detail={analysis.pay ? `${salaries(disclosed)} disclosed` : "No posting showed pay"}
                icon={Wallet01Icon}
              />
              <Figure
                label="Total postings"
                value={String(total)}
                detail={total < analysis.target ? `Below target (${analysis.target})` : `Target was ${analysis.target}`}
                icon={FileSearchIcon}
              />
              <Figure
                label="Last 7 days"
                value={String(analysis.recent_count)}
                detail={`${percent(analysis.recent_count, total)}% of postings`}
                icon={Clock01Icon}
              />
              <Figure
                label="Pay disclosed"
                value={`${percent(disclosed, total)}%`}
                detail={`${disclosed} of ${total} postings`}
                icon={PercentCircleIcon}
              />
            </section>

            <div className="grid divide-y divide-line lg:grid-cols-[1.15fr_1fr] lg:divide-x lg:divide-y-0">
              <div className="min-w-0 space-y-5 py-5 lg:pr-7">
                <section className={`rounded-xl border px-4 py-3.5 ${rating.card}`}>
                  <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Hiring outlook</p>
                  <p className={`mt-1 flex items-center gap-2 text-[16px] font-semibold ${rating.text}`}>
                    <span className={`size-2 shrink-0 rounded-full ${rating.dot}`} aria-hidden />
                    <span>{outlook.rating}</span>
                  </p>
                  <p className="mt-1.5 max-w-[60ch] text-[14px] leading-relaxed text-ink">{sentence(outlook.reason)}</p>
                </section>

                <section>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <HIcon icon={Note01Icon} size={16} className="text-muted" />
                      <h3 className="text-[14px] font-semibold text-ink">Summary for the hiring manager</h3>
                    </div>
                    <CopyButton text={brief.summary} label="Copy" />
                  </div>
                  <p className="mt-2.5 max-w-[60ch] text-[14px] leading-relaxed text-ink">{brief.summary}</p>
                </section>
              </div>

              <div className="min-w-0 space-y-5 py-5 lg:pl-7">
                <section>
                  <div className="flex items-center gap-2">
                    <HIcon icon={Megaphone01Icon} size={16} className="text-muted" />
                    <h3 className="text-[14px] font-semibold text-ink">Recommended job post</h3>
                  </div>

                  <dl className="mt-3.5 space-y-3.5">
                    <div className="divide-y divide-line rounded-xl border border-line">
                      <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                        <dt className="flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-muted">
                          <HIcon icon={Briefcase01Icon} size={14} />
                          Job title
                        </dt>
                        <dd className="min-w-0 truncate text-right text-[14px] font-semibold text-ink">
                          {titleCase(recommendation.job_title)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                        <dt className="flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-muted">
                          <HIcon icon={MoneyBag02Icon} size={14} />
                          Salary band
                        </dt>
                        <dd className="min-w-0 text-right text-[14px] font-semibold whitespace-nowrap text-ink tabular-nums">
                          {analysis.pay ? payBand(analysis.pay) : "Not enough data"}
                        </dd>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[13px] font-medium text-muted">Lead the job description with</dt>
                        {recommendation.top_skills.length > 0 && (
                          <CopyButton text={recommendation.top_skills.join(", ")} label="Copy skills" />
                        )}
                      </div>
                      <dd className="mt-2">
                        {recommendation.top_skills.length ? (
                          <ol className="flex flex-wrap gap-1.5">
                            {recommendation.top_skills.map((skill, idx) => {
                              const isCopied = copiedSkill === skill;
                              const freq = skillCounts.get(skill.toLowerCase());
                              return (
                                <li key={skill}>
                                  <button
                                    type="button"
                                    onClick={() => copySkill(skill)}
                                    title="Click to copy skill"
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-subtle px-2.5 py-1.5 text-[13px] transition-colors duration-150 ease-out hover:bg-muted-surface focus-visible:outline-2 focus-visible:outline-accent"
                                  >
                                    <span className="font-semibold text-accent tabular-nums">{idx + 1}.</span>
                                    <span className="font-medium text-ink">{skill}</span>
                                    {freq !== undefined && (
                                      <span className="text-muted tabular-nums">· {freq}</span>
                                    )}
                                    {isCopied && <HIcon icon={Tick02Icon} size={13} className="text-good" />}
                                  </button>
                                </li>
                              );
                            })}
                          </ol>
                        ) : (
                          <p className="text-[13px] text-muted">
                            No skill came up often enough in these postings. Ask the hiring manager for the must-haves.
                          </p>
                        )}
                      </dd>
                    </div>
                  </dl>
                </section>

                {analysis.pay && <PayRangeBar pay={analysis.pay} />}
              </div>
            </div>
          </div>
        )}

        {tab === "Insights" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5">
              <div className="flex items-center gap-2">
                <HIcon icon={BulbIcon} size={17} className="text-muted" />
                <h3 className="text-[14px] font-semibold text-ink">Verified market insights</h3>
              </div>

              <div role="group" aria-label="Filter by confidence" className="inline-flex rounded-lg bg-subtle p-0.5">
                {CONFIDENCE_FILTERS.map((level) => {
                  const active = confidenceFilter === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setConfidenceFilter(level)}
                      className={`h-7 rounded-md px-2.5 text-[13px] font-medium tabular-nums transition-colors duration-150 ease-out ${
                        active ? "bg-canvas text-ink shadow-2xs" : "text-muted hover:text-ink"
                      }`}
                    >
                      {level} ({countByConfidence[level]})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredInsights.length === 0 ? (
              <p className="py-6 text-[14px] text-muted">
                No insights match the {confidenceFilter.toLowerCase()} confidence filter.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {filteredInsights.map((insight) => (
                  <InsightRow key={insight.finding} insight={insight} sources={sources} />
                ))}
              </ul>
            )}

            <p className="border-t border-line py-3.5 text-[13px] text-muted">
              Confidence is Low below 5 postings, Medium from 5 to 19, and High from 20. It drops one level when search volume ends below target.
            </p>
          </div>
        )}

        {tab === "Market" && (
          <div>
            <div className="grid grid-cols-1 divide-y divide-line border-b border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="min-w-0 py-3.5 sm:pr-4">
                <p className="text-[13px] text-muted">Top requested skill</p>
                <p className="mt-1 truncate text-[15px] font-semibold text-ink">
                  {topSkill ? `${topSkill.name} (${percent(topSkill.count, total)}%)` : "None identified"}
                </p>
              </div>
              <div className="min-w-0 py-3.5 sm:px-4">
                <p className="text-[13px] text-muted">Most active employer</p>
                <p className="mt-1 truncate text-[15px] font-semibold text-ink">
                  {topEmployer ? `${topEmployer.name} (${topEmployer.count})` : "None identified"}
                </p>
              </div>
              <div className="min-w-0 py-3.5 sm:pl-4">
                <p className="text-[13px] text-muted">Sample coverage</p>
                <p className="mt-1 truncate text-[15px] font-semibold text-ink tabular-nums">
                  {total} unique postings analysed
                </p>
              </div>
            </div>

            <div className="grid divide-y divide-line lg:grid-cols-2 lg:divide-x lg:divide-y-0">
              <InteractiveCountBars
                title="Most requested skills"
                icon={Wrench01Icon}
                items={analysis.top_skills}
                total={total}
                sources={sources}
                empty="No skill was named in more than one posting."
                accentClass="text-accent"
                trackClass="bg-accent-soft/85"
              />
              <InteractiveCountBars
                title="Employers hiring most"
                icon={Building03Icon}
                items={analysis.top_employers}
                total={total}
                sources={sources}
                empty="No employer was found."
                accentClass="text-muted"
                trackClass="bg-subtle"
              />
            </div>
          </div>
        )}

        {tab === "Evidence" && (
          <div>
            <ExecutionFlow brief={brief} wasClarified={wasClarified} />

            <div className="grid divide-y divide-line lg:grid-cols-2 lg:divide-x lg:divide-y-0">
              <section className="min-w-0 py-5 lg:pr-6">
                <div className="mb-3 flex items-center gap-2">
                  <HIcon icon={CheckListIcon} size={17} className="text-muted" />
                  <h3 className="text-[14px] font-semibold text-ink">How this brief was made</h3>
                </div>
                <ul className="space-y-2.5 text-[14px]">
                  {brief.run_notes.map((note) => (
                    <li key={note} className="flex items-start gap-2.5">
                      <HIcon icon={Tick02Icon} size={16} className="mt-0.5 text-good" />
                      <span className="leading-relaxed text-ink">{note}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="min-w-0 py-5 lg:pl-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <HIcon icon={Link01Icon} size={17} className="text-muted" />
                    <h3 className="text-[14px] font-semibold text-ink">
                      Source postings ({allSourceIds.length})
                    </h3>
                  </div>
                  <div className="relative w-36">
                    <HIcon
                      icon={Search01Icon}
                      size={14}
                      className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"
                    />
                    <input
                      type="search"
                      value={sourceQuery}
                      onChange={(e) => setSourceQuery(e.target.value)}
                      placeholder="Filter ID…"
                      aria-label="Filter source posting IDs"
                      className="h-8 w-full rounded-lg border border-line bg-canvas pr-2 pl-7 font-mono text-[13px] text-ink placeholder:font-sans placeholder:text-muted/75 focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
                {filteredSourceIds.length === 0 ? (
                  <p className="text-[13px] text-muted">No posting ID matches "{sourceQuery}".</p>
                ) : (
                  <SourceLinks ids={filteredSourceIds} sources={sources} limit={24} />
                )}
              </section>
            </div>
          </div>
        )}

        {tab === "JSON" && <JsonView name={`${name}.json`} data={brief} />}
        {tab === "Markdown" && <MarkdownView name={`${name}.md`} text={markdown} />}
      </div>
    </article>
  );
}
