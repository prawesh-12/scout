import { ChevronRight, Download } from "lucide-react";
import { useState, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { CopyButton, SECONDARY_BUTTON, download } from "./ui";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function Value({ value }: { value: Json }) {
  if (value === null) return <span className="text-muted">null</span>;
  if (typeof value === "string") {
    if (value.startsWith("http")) {
      return (
        <a href={value} target="_blank" rel="noreferrer" className="text-accent hover:underline">
          "{value}"
        </a>
      );
    }
    return <span className="text-good">"{value}"</span>;
  }
  if (typeof value === "number") return <span className="text-accent">{value}</span>;
  if (typeof value === "boolean") return <span className="text-warn">{String(value)}</span>;
  return null;
}

// One key of the tree; objects and arrays fold open and closed
function Node({ name, value, depth }: { name: string | null; value: Json; depth: number }) {
  const [open, setOpen] = useState(depth < 2);
  const key = name !== null && <span className="text-ink">{name}: </span>;
  if (value === null || typeof value !== "object") {
    return (
      <div className="pl-5">
        {key}
        <Value value={value} />
      </div>
    );
  }
  const entries = Array.isArray(value) ? value.map((item, index) => [String(index), item] as const) : Object.entries(value);
  const [start, end] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
  const size = `${entries.length} ${Array.isArray(value) ? "items" : "keys"}`;
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex items-center text-left hover:bg-surface">
        <ChevronRight className={`size-4 shrink-0 text-muted transition ${open ? "rotate-90" : ""}`} aria-hidden />
        <span className="ml-1">
          {key}
          <span className="text-muted">{open ? start : `${start}…${end}`}</span>
          {!open && <span className="ml-2 text-muted/70">{size}</span>}
        </span>
      </button>
      {open && (
        <div className="ml-2 border-l border-line pl-2">
          {entries.map(([child, item]) => (
            <Node key={child} name={Array.isArray(value) ? null : child} value={item} depth={depth + 1} />
          ))}
        </div>
      )}
      {open && <div className="pl-5 text-muted">{end}</div>}
    </div>
  );
}

// Styles for the rendered Markdown, kept close to the brief's own look
const MARKDOWN: Components = {
  h1: ({ children }) => <h1 className="mb-3 text-lg font-semibold">{children}</h1>,
  h2: ({ children }) => <h2 className="mt-5 mb-2 border-b border-line pb-1 text-[15px] font-semibold">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-4 mb-1.5 font-semibold">{children}</h3>,
  p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer" className="break-all text-accent hover:underline">
      {children}
    </a>
  ),
  code: ({ children }) => <code className="rounded bg-surface px-1 font-mono text-[12px]">{children}</code>,
  table: ({ children }) => <table className="my-3 w-full border-collapse text-[13px]">{children}</table>,
  th: ({ children }) => <th className="border border-line bg-surface px-2 py-1 text-left font-medium">{children}</th>,
  td: ({ children }) => <td className="border border-line px-2 py-1">{children}</td>,
};

// A file of the brief: formatted or raw view, with copy and download
function DocView({ name, text, type, formatted }: { name: string; text: string; type: string; formatted: ReactNode }) {
  const [raw, setRaw] = useState(false);
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <span className="flex-1 truncate font-mono text-xs text-muted max-sm:hidden">{name}</span>
        <div role="group" aria-label="View" className="flex rounded-md border border-line p-0.5">
          {["Formatted", "Raw"].map((view) => (
            <button
              key={view}
              aria-pressed={raw === (view === "Raw")}
              onClick={() => setRaw(view === "Raw")}
              className={`h-7 rounded px-2.5 text-xs font-medium ${raw === (view === "Raw") ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
            >
              {view}
            </button>
          ))}
        </div>
        <CopyButton text={text} />
        <button className={SECONDARY_BUTTON} onClick={() => download(name, text, type)}>
          <Download className="size-4" aria-hidden /> <span className="max-sm:sr-only">Download</span>
        </button>
      </div>
      <div className="max-h-[36rem] overflow-auto">
        {raw ? (
          <pre className="bg-surface p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">{text}</pre>
        ) : (
          formatted
        )}
      </div>
    </section>
  );
}

export function JsonView({ name, data }: { name: string; data: object }) {
  const text = JSON.stringify(data, null, 2);
  return (
    <DocView
      name={name}
      text={text}
      type="application/json"
      formatted={
        <div className="p-3 font-mono text-xs leading-6">
          <Node name={null} value={data as Json} depth={0} />
        </div>
      }
    />
  );
}

export function MarkdownView({ name, text }: { name: string; text: string }) {
  return (
    <DocView
      name={name}
      text={text}
      type="text/markdown"
      formatted={
        <article className="max-w-3xl px-6 py-5 text-[14px]">
          <Markdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>
            {text}
          </Markdown>
        </article>
      }
    />
  );
}
