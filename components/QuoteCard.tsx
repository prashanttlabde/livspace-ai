"use client";

import { useId, useState } from "react";
import type { Quote } from "@/lib/engine";
import { inr } from "@/lib/format";
import LockedBar from "./LockedBar";
import { cityLabel, localizeLine, localizeReason, optionLabel } from "@/lib/i18n";
import ShareRow from "./ShareRow";
import { useT } from "./useT";

interface Props {
  quote: Quote;
  /** Only the newest card shows the action buttons, so old cards can't trigger stale actions. */
  interactive: boolean;
  onOpenLine: (quote: Quote, lineId: string, opener: HTMLElement) => void;
  onAskBudget: () => void;
  onReset: () => void;
}

const pill =
  "rounded-full border border-line bg-bg px-4 py-2 text-sm text-muted transition-colors hover:border-ink hover:text-ink";

export default function QuoteCard({ quote, interactive, onOpenLine, onAskBudget, onReset }: Props) {
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const reasonsId = useId();
  const { total, locked, couldChange } = quote;
  const priciest = quote.lines.reduce((a, b) => (b.price > a.price ? b : a));
  const n = couldChange.reasons.length;

  return (
    <article className="mt-3 rounded-card border border-line bg-surface p-4 sm:p-5" aria-label={t.quoteAria}>
      <p className="text-xs text-muted">
        {quote.inputs.bhk}BHK · {cityLabel(quote.inputs.city, lang)} · {t.sampleQuoteWord}
      </p>
      <p className="mt-1 font-serif text-4xl font-semibold leading-tight">{inr(total)}</p>
      <p className="text-xs text-muted">{t.allIn}</p>

      {quote.originalTotal !== undefined && quote.originalTotal !== total && (
        <p className="mt-2 text-xs text-muted">
          {t.originalQuote} <span className="line-through">{inr(quote.originalTotal)}</span>
        </p>
      )}

      <LockedBar t={t} total={total} locked={locked} couldChangeMax={couldChange.max} reasonCount={n}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={reasonsId}
          onClick={() => setOpen((v) => !v)}
          className="font-medium text-accent underline underline-offset-2"
        >
          {t.namedReasons(n)}
        </button>
      </LockedBar>
      {open && (
        <ul id={reasonsId} className="mt-3 space-y-2">
          {couldChange.reasons.map((r) => {
            const lr = localizeReason(r, lang);
            return (
              <li key={r.name} className="rounded-lg bg-warn-soft p-3 text-sm">
                <p className="font-semibold">
                  {lr.name} <span className="font-normal text-muted">· {t.upTo} {inr(r.max)}</span>
                </p>
                <p className="mt-0.5 text-muted">{lr.text}</p>
              </li>
            );
          })}
        </ul>
      )}

      {/* Budget-fit result, when this quote has been fitted (full panel comes in Phase 5) */}
      {(quote.fit || quote.changes) && (
        <div className="mt-4 rounded-lg bg-accent-soft p-3 text-sm">
          {quote.fit && (
            <p className="font-semibold">
              {quote.fit.overBy > 0
                ? t.overBudgetBy(inr(quote.fit.overBy), inr(quote.fit.budget))
                : t.withinBudgetSpare(inr(quote.fit.budget), inr(quote.fit.spareBy))}
            </p>
          )}
          {quote.changes?.map((c) => (
            <p key={c.group} className="mt-1 text-muted">
              {t.groupTier(t.group[c.group], optionLabel(c.group, c.fromTier, c.from, lang), optionLabel(c.group, c.toTier, c.to, lang))}, {t.savesAmount(inr(c.saves))}
            </p>
          ))}
          {interactive && quote.changes && (
            <button type="button" onClick={onReset} className="mt-2 font-medium text-accent underline underline-offset-2">
              {t.backToOriginal}
            </button>
          )}
        </div>
      )}

      {/* Item rows */}
      <ul className="mt-4 divide-y divide-line border-t border-line">
        {quote.lines.map((l) => {
          const { name, sub } = localizeLine(l, lang);
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={(e) => onOpenLine(quote, l.id, e.currentTarget)}
                aria-label={`${name}, ${sub}, ${inr(l.price)}. ${t.showDetails}`}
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
            {t.fitToMyBudget}
          </button>
          <button type="button" onClick={(e) => onOpenLine(quote, priciest.id, e.currentTarget)} className={pill}>
            {t.whyThisPrice}
          </button>
        </div>
      )}
      {interactive && <ShareRow quote={quote} />}
    </article>
  );
}
