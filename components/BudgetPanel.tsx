"use client";

import { useMemo, useState } from "react";
import { fitToBudget, type Quote } from "@/lib/engine";
import { useT } from "./useT";
import { inr } from "@/lib/format";

const STEP = 10000;
const MIN = 50000;
const MAX = 50000000;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, Math.round(n)));

interface Props {
  /** The quote before any fit. The panel always fits from this, so a higher budget restores items. */
  original: Quote;
  /** The proposal this card opened with; gives the starting budget. */
  initial: Quote;
  /** The quote the customer currently has applied. */
  current: Quote | undefined;
  /** Only the newest panel is live; older ones are a read-only record. */
  interactive: boolean;
  onApply: (proposal: Quote) => void;
  onReset: () => void;
  /** Called once per budget the customer settles on, for the metrics. */
  onBudgetSet?: (budget: number) => void;
}

const same = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).every((k) => a[k] === b[k]);

export default function BudgetPanel({ original, initial, current, interactive, onApply, onReset, onBudgetSet }: Props) {
  const { t } = useT();
  const [budget, setBudget] = useState(clamp(initial.fit?.budget ?? original.total));
  const [draft, setDraft] = useState<string | null>(null);
  const proposal = useMemo(() => fitToBudget(original, budget), [original, budget]);

  const hasChanges = !!proposal.changes?.length;
  const origOver = Math.max(0, original.total - budget);
  const stillOver = (proposal.fit?.overBy ?? 0) > 0;
  const applied = !!current && current.fit?.budget === budget && same(current.inputs.options, proposal.inputs.options) && hasChanges;
  const canReset = !!current?.changes?.length;
  const pct = Math.min(100, (proposal.total / budget) * 100);

  const commitDraft = () => {
    if (draft === null) return;
    const n = Number(draft.replace(/\D/g, ""));
    if (n > 0) {
      setBudget(clamp(n));
      onBudgetSet?.(clamp(n));
    }
    setDraft(null);
  };

  const step = (d: number) => {
    const b = clamp(budget + d);
    setBudget(b);
    onBudgetSet?.(b);
  };

  const stepBtn =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-lg text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <section className="mt-3 rounded-card border border-line bg-surface p-4 text-sm sm:p-5" aria-label={t.budgetTitle}>
      <h3 className="font-serif text-lg font-semibold">{t.budgetTitle}</h3>
      <p className="mt-0.5 text-xs text-muted">{t.budgetNote}</p>

      <div className="mt-4 flex items-center justify-center gap-3">
        <button type="button" className={stepBtn} disabled={!interactive || budget <= MIN} onClick={() => step(-STEP)} aria-label={t.lowerAria}>
          −
        </button>
        <label className="sr-only" htmlFor={`budget-${initial.id}`}>
          {t.budgetInputLabel}
        </label>
        <input
          id={`budget-${initial.id}`}
          inputMode="numeric"
          disabled={!interactive}
          value={draft ?? inr(budget)}
          onFocus={(e) => {
            // Switch to plain digits, then select them after React has re-rendered the new text.
            const el = e.currentTarget;
            setDraft(String(budget));
            requestAnimationFrame(() => el.select());
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitDraft();
              e.currentTarget.blur();
            }
          }}
          className="w-40 rounded-lg border border-line bg-field px-3 py-2 text-center font-serif text-2xl font-semibold tabular-nums disabled:opacity-60"
        />
        <button type="button" className={stepBtn} disabled={!interactive || budget >= MAX} onClick={() => step(STEP)} aria-label={t.raiseAria}>
          +
        </button>
      </div>

      <p className="mt-4 text-center font-medium">
        {origOver > 0 ? t.origOver(inr(origOver)) : t.origWithin(inr(budget - original.total))}
      </p>

      <div
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-field"
        role="img"
        aria-label={t.barAria(inr(proposal.total), stillOver ? inr(proposal.fit?.overBy ?? 0) : null)}
      >
        <div className={stillOver ? "h-full bg-accent" : "h-full bg-ink"} style={{ width: `${pct}%` }} />
      </div>

      {hasChanges ? (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {proposal.changes!.map((c) => (
            <li key={c.group} className="flex items-baseline justify-between gap-3 py-2.5">
              <span>
                {t.groupTier(t.group[c.group], t.tier[c.fromTier], t.tier[c.toTier])}
              </span>
              <span className="shrink-0 text-muted">{t.savesAmount(inr(c.saves))}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-lg bg-bg p-3 text-center text-muted">{t.noChanges}</p>
      )}

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-muted">{t.newTotal}</span>
        <span className="font-serif text-xl font-semibold">{inr(proposal.total)}</span>
      </div>
      <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
        <span>{t.originalTotal}</span>
        <span>{inr(original.total)}</span>
      </div>

      {stillOver && (
        <p className="mt-3 rounded-lg bg-warn-soft p-3">
          {t.leanestOver(inr(proposal.fit!.overBy))}
        </p>
      )}
      {!stillOver && hasChanges && (
        <p className="mt-3 text-center text-muted">{t.withinSpare(inr(proposal.fit!.spareBy))}</p>
      )}

      {interactive && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!hasChanges || applied}
            onClick={() => onApply(proposal)}
            className="rounded-md bg-ink px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-bg hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
          >
            {applied ? t.applied : t.applyChanges}
          </button>
          {canReset && (
            <button type="button" onClick={onReset} className="rounded-full border border-line bg-bg px-4 py-2.5 text-sm text-muted hover:border-ink hover:text-ink">
              {t.backToOriginal}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
