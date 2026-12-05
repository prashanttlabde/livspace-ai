"use client";

import { useId, useState } from "react";
import type { Quote } from "@/lib/engine";
import { inr } from "@/lib/format";

interface Props {
  quote: Quote;
  /** Only the newest card shows the action buttons, so old cards can't trigger stale actions. */
  interactive: boolean;
  onOpenLine: (quote: Quote, lineId: string, opener: HTMLElement) => void;
  onAskBudget: () => void;
  onReset: () => void;
}

function splitLabel(label: string, status: "locked" | "partly"): [string, string] {
  const i = label.indexOf(": ");
  if (i > 0) return [label.slice(0, i), label.slice(i + 2)];
  return [label, status === "partly" ? "Could change, see reasons" : "Fixed amount"];
}

const pill =
  "rounded-full border border-line bg-bg px-4 py-2 text-sm text-muted transition-colors hover:border-ink hover:text-ink";

export default function QuoteCard({ quote, interactive, onOpenLine, onAskBudget, onReset }: Props) {
  const [open, setOpen] = useState(false);
  const reasonsId = useId();
  const { total, locked, couldChange } = quote;
  const lockedPct = total > 0 ? Math.max(0, Math.min(100, (locked / total) * 100)) : 100;
  const priciest = quote.lines.reduce((a, b) => (b.price > a.price ? b : a));
  const n = couldChange.reasons.length;

  return (
    <article className="mt-3 rounded-card border border-line bg-surface p-4 sm:p-5" aria-label="Sample quote">
      <p className="text-xs text-muted">
        {quote.inputs.bhk}BHK · {quote.inputs.city} · sample quote
      </p>
      <p className="mt-1 font-serif text-4xl font-semibold leading-tight">{inr(total)}</p>
      <p className="text-xs text-muted">all-in, incl. GST and installation</p>

      {quote.originalTotal !== undefined && quote.originalTotal !== total && (
        <p className="mt-2 text-xs text-muted">
          Original quote: <span className="line-through">{inr(quote.originalTotal)}</span>
        </p>
      )}

      {/* Locked vs could-change */}
      <div
        className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-field"
        role="img"
        aria-label={`Locked ${inr(locked)}, could change up to ${inr(couldChange.max)}`}
      >
        <div className="bg-ink" style={{ width: `${lockedPct}%` }} />
        <div className="bg-accent" style={{ width: `${100 - lockedPct}%`, minWidth: couldChange.max > 0 ? 6 : 0 }} />
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-ink align-middle" aria-hidden="true" />
          Locked <strong className="font-semibold">{inr(locked)}</strong>
        </p>
        <p>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-accent align-middle" aria-hidden="true" />
          Could change up to <strong className="font-semibold">{inr(couldChange.max)}</strong>, for{" "}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={reasonsId}
            onClick={() => setOpen((v) => !v)}
            className="font-medium text-accent underline underline-offset-2"
          >
            {n} named reasons
          </button>
        </p>
      </div>
      {open && (
        <ul id={reasonsId} className="mt-3 space-y-2">
          {couldChange.reasons.map((r) => (
            <li key={r.name} className="rounded-lg bg-warn-soft p-3 text-sm">
              <p className="font-semibold">
                {r.name} <span className="font-normal text-muted">· up to {inr(r.max)}</span>
              </p>
              <p className="mt-0.5 text-muted">{r.text}</p>
            </li>
          ))}
        </ul>
      )}

      {/* Budget-fit result, when this quote has been fitted (full panel comes in Phase 5) */}
      {(quote.fit || quote.changes) && (
        <div className="mt-4 rounded-lg bg-accent-soft p-3 text-sm">
          {quote.fit && (
            <p className="font-semibold">
              {quote.fit.overBy > 0
                ? `${inr(quote.fit.overBy)} over your ${inr(quote.fit.budget)} budget`
                : `Within your ${inr(quote.fit.budget)} budget, ${inr(quote.fit.spareBy)} to spare`}
            </p>
          )}
          {quote.changes?.map((c) => (
            <p key={c.group} className="mt-1 text-muted">
              {c.from} to {c.to}, saves {inr(c.saves)}
            </p>
          ))}
          {interactive && quote.changes && (
            <button type="button" onClick={onReset} className="mt-2 font-medium text-accent underline underline-offset-2">
              Back to original quote
            </button>
          )}
        </div>
      )}

      {/* Item rows */}
      <ul className="mt-4 divide-y divide-line border-t border-line">
        {quote.lines.map((l) => {
          const [name, sub] = splitLabel(l.label, l.status);
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={(e) => onOpenLine(quote, l.id, e.currentTarget)}
                aria-label={`${name}, ${sub}, ${inr(l.price)}. Show details`}
                className="flex w-full items-center gap-3 py-3 text-left hover:bg-bg/60"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{name}</span>
                  <span className="block truncate text-xs text-muted">{sub}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{inr(l.price)}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>

      {interactive && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onAskBudget} className={pill}>
            Fit to my budget
          </button>
          <button type="button" onClick={(e) => onOpenLine(quote, priciest.id, e.currentTarget)} className={pill}>
            Why this price?
          </button>
          <button type="button" disabled title="Coming soon" className={`${pill} cursor-not-allowed opacity-50 hover:border-line hover:text-muted`}>
            Download PDF · soon
          </button>
          <button type="button" disabled title="Coming soon" className={`${pill} cursor-not-allowed opacity-50 hover:border-line hover:text-muted`}>
            Share on WhatsApp · soon
          </button>
        </div>
      )}
    </article>
  );
}
