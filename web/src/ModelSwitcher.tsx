import { ArrowDown01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import type { Provider } from "./api";
import claudeLogo from "./assets/providers/claude.svg";
import geminiLogo from "./assets/providers/gemini.svg";
import groqLogo from "./assets/providers/groq.svg";
import { HIcon } from "./ui";

const LOGOS: Record<string, { src: string; tile: string }> = {
  groq: { src: groqLogo, tile: "bg-[#f55036]" },
  gemini: { src: geminiLogo, tile: "bg-canvas ring-1 ring-line" },
  anthropic: { src: claudeLogo, tile: "bg-canvas ring-1 ring-line" },
};

export function ProviderLogo({ id, size = 20 }: { id: string; size?: number }) {
  const logo = LOGOS[id];
  if (!logo) return null;
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-md ${logo.tile}`}
      style={{ width: size, height: size }}
    >
      <img src={logo.src} alt="" style={{ width: size * 0.65, height: size * 0.65 }} />
    </span>
  );
}

type Props = {
  providers: Provider[];
  selected: string | null;
  onSelect: (id: string) => void;
  disabled?: boolean;
};

export default function ModelSwitcher({ providers, selected, onSelect, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = providers.find((provider) => provider.id === selected);
  const noKeys = providers.length > 0 && !providers.some((provider) => provider.available);

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        disabled={disabled || noKeys}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex h-8 max-w-full min-w-0 items-center gap-2 rounded-xl px-2 text-[13px] text-ink transition-colors duration-150 ease-out hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent"
      >
        {current ? (
          <>
            <ProviderLogo id={current.id} size={20} />
            <span className="font-medium">{current.name}</span>
            <span className="truncate text-muted max-sm:hidden">{current.model}</span>
            {current.fallback && (
              <span className="truncate text-muted max-md:hidden">· falls back to {current.fallback}</span>
            )}
          </>
        ) : (
          <span className="text-muted">{noKeys ? "No API keys set" : "Loading models…"}</span>
        )}
        {!noKeys && <HIcon icon={ArrowDown01Icon} size={14} className="shrink-0 text-muted" />}
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Model provider"
          className="absolute bottom-full left-0 z-30 mb-2 w-72 rounded-xl border border-line bg-canvas p-1 shadow-[0_8px_24px_rgba(0,0,0,0.10)]"
        >
          {providers.map((provider) => (
            <li key={provider.id}>
              <button
                type="button"
                role="option"
                aria-selected={provider.id === selected}
                disabled={!provider.available}
                onClick={() => {
                  onSelect(provider.id);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 ease-out hover:bg-subtle disabled:cursor-not-allowed disabled:hover:bg-transparent"
              >
                <span className={provider.available ? "" : "opacity-40 grayscale"}>
                  <ProviderLogo id={provider.id} size={26} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[13px] font-medium ${provider.available ? "text-ink" : "text-muted"}`}>
                    {provider.name}
                  </span>
                  <span className="block truncate text-[12px] text-muted">
                    {provider.model}
                    {provider.available && provider.fallback && ` · falls back to ${provider.fallback}`}
                  </span>
                </span>
                {provider.available ? (
                  provider.id === selected && <HIcon icon={Tick02Icon} size={16} className="text-accent" />
                ) : (
                  <span className="rounded-md bg-muted-surface px-1.5 py-0.5 text-[11px] font-medium text-muted">
                    No key
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
