"use client";

import { useMemo, useState } from "react";
import { fitToBudget, type Quote, type Tier } from "@/lib/engine";
import { GROUP_TITLE } from "@/lib/engine/ratecard";
import { inr } from "@/lib/format";

const STEP = 10000;
const MIN = 50000;
const MAX = 50000000;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, Math.round(n)));
const cap = (t: Tier) => t.charAt(0).toUpperCase() + t.slice(1);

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
}

const same = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).every((k) => a[k] === b[k]);

export default function BudgetPanel({ original, initial, current, interactive, onApply, onReset }: Props) {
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
    if (n > 0) setBudget(clamp(n));
    setDraft(null);
  };

  const stepBtn =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-lg text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <section className="mt-3 rounded-card border border-line bg-surface p-4 text-sm sm:p-5" aria-label="Fit to your budget">
      <h3 className="font-serif text-lg font-semibold">Fit to your budget</h3>
      <p className="mt-0.5 text-xs text-muted">Nothing changes until you tap Apply. No discounts, only scope and materials.</p>

      <div className="mt-4 flex items-center justify-center gap-3">
        <button type="button" className={stepBtn} disabled={!interactive || budget <= MIN} onClick={() => setBudget(clamp(budget - STEP))} aria-label="Lower budget by ten thousand rupees">
          −
        </button>
        <label className="sr-only" htmlFor={`budget-${initial.id}`}>
          Your budget in rupees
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
        <button type="button" className={stepBtn} disabled={!interactive || budget >= MAX} onClick={() => setBudget(clamp(budget + STEP))} aria-label="Raise budget by ten thousand rupees">
          +
        </button>
      </div>

      <p className="mt-4 text-center font-medium">
        {origOver > 0 ? `Your original quote is ${inr(origOver)} over this budget` : `Your original quote is within this budget, ${inr(budget - original.total)} to spare`}
      </p>

      <div
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-field"
        role="img"
        aria-label={stillOver ? `New total ${inr(proposal.total)}, ${inr(proposal.fit?.overBy ?? 0)} over budget` : `New total ${inr(proposal.total)}, within budget`}
      >
        <div className={stillOver ? "h-full bg-accent" : "h-full bg-ink"} style={{ width: `${pct}%` }} />
      </div>

      {hasChanges ? (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {proposal.changes!.map((c) => (
            <li key={c.group} className="flex items-baseline justify-between gap-3 py-2.5">
              <span>
                <span className="font-medium">{GROUP_TITLE[c.group]}:</span> {cap(c.fromTier)} to {c.toTier}
              </span>
              <span className="shrink-0 text-muted">saves {inr(c.saves)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-lg bg-bg p-3 text-center text-muted">No changes needed at this budget.</p>
      )}

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-muted">New total</span>
        <span className="font-serif text-xl font-semibold">{inr(proposal.total)}</span>
      </div>
      <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
        <span>Original total</span>
        <span>{inr(original.total)}</span>
      </div>

      {stillOver && (
        <p className="mt-3 rounded-lg bg-warn-soft p-3">
          Even the leanest options stay {inr(proposal.fit!.overBy)} over this budget. A human designer can help from here.
        </p>
      )}
      {!stillOver && hasChanges && (
        <p className="mt-3 text-center text-muted">Within budget, {inr(proposal.fit!.spareBy)} to spare.</p>
      )}

      {interactive && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!hasChanges || applied}
            onClick={() => onApply(proposal)}
            className="rounded-md bg-ink px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-bg hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
          >
            {applied ? "Applied" : "Apply these changes"}
          </button>
          {canReset && (
            <button type="button" onClick={onReset} className="rounded-full border border-line bg-bg px-4 py-2.5 text-sm text-muted hover:border-ink hover:text-ink">
              Back to original quote
            </button>
          )}
        </div>
      )}
    </section>
  );
}
