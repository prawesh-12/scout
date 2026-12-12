import { ArrowRight01Icon, Download01Icon, File02Icon, SourceCodeIcon } from "@hugeicons/core-free-icons";
import { useState, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { CopyButton, GHOST_BUTTON, HIcon, download } from "./ui";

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
  if (typeof value === "number") return <span className="text-run">{value}</span>;
  if (typeof value === "boolean") return <span className="text-warn">{String(value)}</span>;
  return null;
}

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
  const entries = Array.isArray(value)
    ? value.map((item, index) => [String(index), item] as const)
    : Object.entries(value);
  const [start, end] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
  const size = `${entries.length} ${Array.isArray(value) ? "items" : "keys"}`;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center rounded px-1 text-left transition-colors duration-150 ease-out hover:bg-subtle"
      >
        <HIcon
          icon={ArrowRight01Icon}
          size={14}
          className={`text-muted transition-transform duration-150 ease-out ${open ? "rotate-90" : ""}`}
        />
        <span className="ml-1">
          {key}
          <span className="text-muted">{open ? start : `${start}…${end}`}</span>
          {!open && <span className="ml-2 text-muted/80">{size}</span>}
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

const MARKDOWN: Components = {
  h1: ({ children }) => <h1 className="mb-3 text-[20px] font-semibold tracking-tight text-ink">{children}</h1>,
  h2: ({ children }) => (
    <h2 className="mt-6 mb-2.5 border-b border-line pb-1.5 text-[16px] font-semibold text-ink">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="mt-4 mb-1.5 text-[14px] font-semibold text-ink">{children}</h3>,
  p: ({ children }) => <p className="my-2.5 text-[14px] leading-relaxed text-ink">{children}</p>,
  ul: ({ children }) => <ul className="my-2.5 list-disc space-y-1.5 pl-5 text-[14px]">{children}</ul>,
  ol: ({ children }) => <ol className="my-2.5 list-decimal space-y-1.5 pl-5 text-[14px]">{children}</ol>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer" className="break-all text-accent hover:underline">
      {children}
    </a>
  ),
  code: ({ children }) => <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[13px]">{children}</code>,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto border-y border-line">
      <table className="w-full border-collapse text-[13px]">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-line bg-subtle/60 px-3 py-2 text-left font-semibold text-ink">{children}</th>
  ),
  td: ({ children }) => <td className="border-b border-line/70 px-3 py-2 text-ink last:border-b-0">{children}</td>,
};

function DocView({
  name,
  text,
  type,
  isJson,
  formatted,
}: {
  name: string;
  text: string;
  type: string;
  isJson?: boolean;
  formatted: ReactNode;
}) {
  const [raw, setRaw] = useState(false);
  return (
    <section className="min-w-0 bg-canvas">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-3">
        <span className="inline-flex min-w-0 items-center gap-2 truncate font-mono text-[13px] text-muted">
          <HIcon icon={isJson ? SourceCodeIcon : File02Icon} size={15} className="text-muted" />
          <span className="truncate">{name}</span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <div role="group" aria-label="View format" className="inline-flex rounded-lg bg-subtle p-0.5">
            {["Formatted", "Raw"].map((view) => {
              const active = raw === (view === "Raw");
              return (
                <button
                  key={view}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRaw(view === "Raw")}
                  className={`h-7 rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 ease-out ${
                    active ? "bg-canvas text-ink shadow-2xs" : "text-muted hover:text-ink"
                  }`}
                >
                  {view}
                </button>
              );
            })}
          </div>
          <CopyButton text={text} />
          <button type="button" className={GHOST_BUTTON} onClick={() => download(name, text, type)}>
            <HIcon icon={Download01Icon} size={15} className="text-muted" />
            <span>Download</span>
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        {raw ? (
          <pre className="py-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-ink">{text}</pre>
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
      isJson
      formatted={
        <div className="py-4 font-mono text-[13px] leading-6">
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
        <article className="max-w-[68ch] py-5 text-[14px]">
          <Markdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>
            {text}
          </Markdown>
        </article>
      }
    />
  );
}
