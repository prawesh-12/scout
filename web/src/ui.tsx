import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  AlertCircleIcon,
  ArrowUpRight01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  RecordIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { useState } from "react";
import type { Insight, MarketBrief } from "./api";

export function HIcon({
  icon,
  size = 16,
  strokeWidth = 1.75,
  className = "",
}: {
  icon: IconSvgElement;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      strokeWidth={strokeWidth}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}

const BUTTON_BASE =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 " +
  "text-[14px] font-medium transition-[background-color,border-color,color,opacity] duration-150 ease-out " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-40";

export const PRIMARY_BUTTON = `${BUTTON_BASE} bg-ink text-white hover:bg-[#26282e]`;
export const SECONDARY_BUTTON = `${BUTTON_BASE} border border-line bg-canvas text-ink hover:border-line-strong hover:bg-subtle`;
export const GHOST_BUTTON =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 " +
  "text-[13px] font-medium text-muted transition-[background-color,color] duration-150 ease-out " +
  "hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export type Tone = "neutral" | "accent" | "run" | "good" | "warn" | "bad";

const DOT_TONES: Record<Tone, string> = {
  neutral: "bg-muted",
  accent: "bg-accent-bright",
  run: "bg-run",
  good: "bg-good",
  warn: "bg-warn",
  bad: "bg-bad",
};

const TEXT_TONES: Record<Tone, string> = {
  neutral: "text-muted",
  accent: "text-accent",
  run: "text-run",
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
};

export function StatusIndicator({
  label,
  tone = "neutral",
  pulse = false,
}: {
  label: string;
  tone?: Tone;
  pulse?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2 text-[13px] font-medium ${TEXT_TONES[tone]}`}>
      <span className="relative flex size-2 shrink-0 items-center justify-center" aria-hidden>
        {pulse && <span className={`absolute inline-flex size-full animate-ping rounded-full opacity-60 ${DOT_TONES[tone]}`} />}
        <span className={`relative inline-flex size-2 rounded-full ${DOT_TONES[tone]}`} />
      </span>
      {label}
    </span>
  );
}

const CONFIDENCE: Record<Insight["confidence"], { color: string; icon: IconSvgElement; label: string }> = {
  High: { color: "text-good", icon: CheckmarkCircle02Icon, label: "High confidence" },
  Medium: { color: "text-warn", icon: RecordIcon, label: "Medium confidence" },
  Low: { color: "text-muted", icon: AlertCircleIcon, label: "Low confidence" },
};

export function ConfidenceIndicator({ level }: { level: Insight["confidence"] }) {
  const { color, icon, label } = CONFIDENCE[level];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${color}`}>
      <HIcon icon={icon} size={15} />
      {label}
    </span>
  );
}

export function SourceLinks({
  ids,
  sources,
  limit = 18,
}: {
  ids: string[];
  sources: Record<string, string>;
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? ids : ids.slice(0, limit);
  const remaining = ids.length - visible.length;

  return (
    <div className="space-y-2.5">
      <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
        {visible.map((id) => (
          <li key={id}>
            <a
              href={sources[id]}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 rounded-md bg-subtle px-2 py-0.5 font-mono text-[13px] text-muted transition-colors duration-150 ease-out hover:bg-muted-surface hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
            >
              {id}
              <HIcon icon={ArrowUpRight01Icon} size={13} className="opacity-70" />
            </a>
          </li>
        ))}
      </ul>
      {remaining > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="text-[13px] font-medium text-accent transition-colors duration-150 ease-out hover:underline"
        >
          Show {remaining} more source postings
        </button>
      )}
      {expanded && ids.length > limit && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="text-[13px] font-medium text-muted transition-colors duration-150 ease-out hover:text-ink"
        >
          Collapse list
        </button>
      )}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button type="button" className={GHOST_BUTTON} onClick={copy}>
      <HIcon icon={copied ? Tick02Icon : Copy01Icon} size={15} className={copied ? "text-good" : "text-muted"} />
      <span>{copied ? "Copied" : label}</span>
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

export type Pay = NonNullable<MarketBrief["analysis"]["pay"]>;

export function money(amount: number, currency: string) {
  return `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
}

/** "INR 900,000" for one value, "INR 1,100,000 – 1,600,000" for a range. */
export function payBand(pay: Pay) {
  if (Math.round(pay.p25) === Math.round(pay.p75)) return money(pay.p25, pay.currency);
  return `${money(pay.p25, pay.currency)} – ${Math.round(pay.p75).toLocaleString("en-US")}`;
}

export function titleCase(text: string) {
  if (text !== text.toLowerCase()) return text;
  return text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}
