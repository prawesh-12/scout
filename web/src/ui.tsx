import { CircleAlert, CircleCheck, CircleDot, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Insight } from "./api";

// One button system: primary for the main action, secondary for everything else
const BUTTON =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold " +
  "transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 " +
  "disabled:cursor-not-allowed disabled:opacity-50";
export const PRIMARY_BUTTON = `${BUTTON} bg-brand-600 text-white hover:bg-brand-700 active:scale-[0.98]`;
export const SECONDARY_BUTTON = `${BUTTON} border border-slate-300 bg-white text-slate-700 hover:bg-slate-100`;

export function Card({
  title,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-6 shadow-sm ${className}`}>
      <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
        <Icon className="size-5 text-brand-600" aria-hidden />
        {title}
      </h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <Icon className="size-4" aria-hidden />
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

const CONFIDENCE = {
  High: { style: "bg-green-50 text-green-800 ring-green-200", icon: CircleCheck },
  Medium: { style: "bg-amber-50 text-amber-800 ring-amber-200", icon: CircleDot },
  Low: { style: "bg-slate-100 text-slate-700 ring-slate-300", icon: CircleAlert },
};

// Icon plus word, so the level never depends on colour alone
export function ConfidenceBadge({ level }: { level: Insight["confidence"] }) {
  const { style, icon: Icon } = CONFIDENCE[level];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${style}`}>
      <Icon className="size-3.5" aria-hidden />
      {level}
    </span>
  );
}

export function SourceLinks({ ids, sources }: { ids: string[]; sources: Record<string, string> }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <li key={id}>
          <a
            href={sources[id]}
            target="_blank"
            rel="noreferrer"
            className="inline-block rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            {id} ↗
          </a>
        </li>
      ))}
    </ul>
  );
}
