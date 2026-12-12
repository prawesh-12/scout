import { CircleAlert, CircleCheck, CircleDot, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Insight } from "./api";

// One button system: ink for the main action, outline for everything else
const BUTTON =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 " +
  "text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-40";
export const PRIMARY_BUTTON = `${BUTTON} bg-ink text-white hover:bg-neutral-700 active:scale-[0.98]`;
export const SECONDARY_BUTTON = `${BUTTON} border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100`;

// A large icon on a tinted tile; the main visual anchor on cards and steps
export function IconTile({
  icon: Icon,
  size = "md",
  tone = "neutral",
}: {
  icon: LucideIcon;
  size?: "md" | "lg" | "xl";
  tone?: "neutral" | "brand" | "ink" | "amber" | "red";
}) {
  const sizes = { md: "size-10 [&>svg]:size-5", lg: "size-12 [&>svg]:size-6", xl: "size-16 [&>svg]:size-8" };
  const tones = {
    neutral: "bg-neutral-100 text-neutral-700",
    brand: "bg-brand-50 text-brand-700",
    ink: "bg-ink text-white",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
  };
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl ${sizes[size]} ${tones[tone]}`}>
      <Icon aria-hidden />
    </span>
  );
}

export function Panel({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <IconTile icon={icon} />
        <h3 className="flex-1 font-semibold text-neutral-900">{title}</h3>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Stat({
  icon,
  label,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <IconTile icon={icon} size="lg" tone="brand" />
      <div className="min-w-0">
        <p className="eyebrow">{label}</p>
        <p className="mt-1 truncate text-xl font-bold text-neutral-900">{value}</p>
        <p className="mt-0.5 text-xs text-neutral-500">{detail}</p>
      </div>
    </div>
  );
}

const CONFIDENCE = {
  High: { style: "bg-green-50 text-green-800 ring-green-200", icon: CircleCheck },
  Medium: { style: "bg-amber-50 text-amber-800 ring-amber-200", icon: CircleDot },
  Low: { style: "bg-neutral-100 text-neutral-700 ring-neutral-300", icon: CircleAlert },
};

// Icon plus word, so the level never depends on colour alone
export function ConfidenceBadge({ level }: { level: Insight["confidence"] }) {
  const { style, icon: Icon } = CONFIDENCE[level];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium uppercase ring-1 ${style}`}>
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
            className="inline-block rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 font-mono text-xs text-neutral-700 hover:border-brand-600 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            {id} ↗
          </a>
        </li>
      ))}
    </ul>
  );
}

export function download(name: string, text: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function fileName(role: string, location: string) {
  return `${role}-${location}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}
