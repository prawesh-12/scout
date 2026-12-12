import { Check, CircleAlert, CircleCheck, CircleDot, Copy, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Insight } from "./api";

// One button system: ink for the main action, outline for everything else
const BUTTON =
  "relative inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 " +
  "text-[13px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40";
export const PRIMARY_BUTTON = `${BUTTON} bg-ink text-white hover:bg-ink/85`;
export const SECONDARY_BUTTON = `${BUTTON} border border-line bg-white text-ink hover:bg-surface`;

export type Tone = "neutral" | "accent" | "ink" | "good" | "warn" | "bad";
const TONES: Record<Tone, string> = {
  neutral: "bg-surface text-muted",
  accent: "bg-accent-soft text-accent",
  ink: "bg-ink text-white",
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};

// An icon on a tinted square, used for list rows, headers and statuses
export function IconTile({ icon: Icon, size = "md", tone = "neutral" }: { icon: LucideIcon; size?: "sm" | "md" | "lg"; tone?: Tone }) {
  const sizes = { sm: "size-7 [&>svg]:size-4", md: "size-8 [&>svg]:size-[18px]", lg: "size-10 [&>svg]:size-5" };
  return (
    <span className={`grid shrink-0 place-items-center rounded-md ${sizes[size]} ${TONES[tone]}`}>
      <Icon aria-hidden />
    </span>
  );
}

export function Panel({ title, icon: Icon, action, children }: { title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-white">
      <div className="flex h-11 items-center gap-2 border-b border-line px-4">
        <Icon className="size-4 text-muted" aria-hidden />
        <h3 className="flex-1 text-[13px] font-semibold">{title}</h3>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

const CONFIDENCE = {
  High: { style: "bg-good-soft text-good", icon: CircleCheck },
  Medium: { style: "bg-warn-soft text-warn", icon: CircleDot },
  Low: { style: "bg-surface text-muted", icon: CircleAlert },
};

// Icon plus word, so the level never depends on colour alone
export function ConfidenceBadge({ level }: { level: Insight["confidence"] }) {
  const { style, icon: Icon } = CONFIDENCE[level];
  return (
    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${style}`}>
      <Icon className="size-3.5" aria-hidden />
      {level}
    </span>
  );
}

export function SourceLinks({ ids, sources }: { ids: string[]; sources: Record<string, string> }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <li key={id}>
          <a
            href={sources[id]}
            target="_blank"
            rel="noreferrer"
            className="inline-block rounded border border-line px-1.5 py-0.5 font-mono text-xs text-muted hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            {id} ↗
          </a>
        </li>
      ))}
    </ul>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  const Icon = copied ? Check : Copy;
  return (
    <button className={SECONDARY_BUTTON} onClick={copy}>
      <Icon className="size-4" aria-hidden /> <span className="max-sm:sr-only">{copied ? "Copied" : label}</span>
    </button>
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

// The model sometimes returns titles in lower case; capitalise only those
export function titleCase(text: string) {
  if (text !== text.toLowerCase()) return text;
  return text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}
