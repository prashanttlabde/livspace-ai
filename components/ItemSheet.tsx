"use client";

import { useEffect, useRef } from "react";
import type { Quote } from "@/lib/engine";
import { inr } from "@/lib/format";
import { localizeLine } from "@/lib/i18n";
import { useT } from "./useT";

/** Slides up inside the chat panel: what a line includes, what it doesn't, and why it costs this. */
export default function ItemSheet({ quote, lineId, onClose }: { quote: Quote; lineId: string; onClose: () => void }) {
  const { t, lang } = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  const line = quote.lines.find((l) => l.id === lineId);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!line) return null;
  const loc = localizeLine(line, lang);
  const title = line.group in t.group ? `${loc.name}: ${loc.sub}` : loc.name;
  return (
    <div className="absolute inset-0 z-30 flex items-end" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-ink/45" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="sheet-in relative max-h-[85%] w-full overflow-y-auto rounded-t-[24px] bg-surface p-5 shadow-[0_-10px_40px_rgba(43,38,34,0.25)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="sheet-title" className="font-serif text-xl font-semibold leading-snug">
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {inr(line.price)} · {line.status === "partly" ? t.statusPartly : t.statusLocked}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeAria}
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-field hover:text-ink"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted">{t.includes}</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {loc.includes.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted">{t.notIncluded}</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {loc.excludes.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted">{t.whyThisPriceHeading}</h3>
        <p className="mt-2 text-sm leading-6">{loc.why}</p>

        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-md bg-ink px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-bg hover:bg-black"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}
