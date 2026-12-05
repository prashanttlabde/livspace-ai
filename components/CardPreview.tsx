import type { Card } from "@/lib/llm/tools";
import { inr } from "@/lib/format";

// Plain preview of the cards. Phase 4 replaces the quote card with the full design.
export default function CardPreview({ card }: { card: Card }) {
  const box = "mt-3 rounded-card border border-line bg-surface p-4 text-sm";
  if (card.type === "quote" || card.type === "budget") {
    const q = card.quote;
    return (
      <div className={box}>
        <p className="text-xs text-muted">
          {q.inputs.bhk}BHK · {q.inputs.city} · sample quote
        </p>
        <p className="mt-1 font-serif text-3xl font-semibold">{inr(q.total)}</p>
        <p className="text-xs text-muted">all-in, incl. GST and installation</p>
        {q.originalTotal !== undefined && q.originalTotal !== q.total && (
          <p className="mt-1 text-xs text-muted">Original quote: {inr(q.originalTotal)}</p>
        )}
        <p className="mt-3">
          Locked {inr(q.locked)} · Could change up to {inr(q.couldChange.max)}
        </p>
        {q.fit && (
          <p className="mt-1 font-medium">
            {q.fit.overBy > 0 ? `${inr(q.fit.overBy)} over your ${inr(q.fit.budget)} budget` : `Within your ${inr(q.fit.budget)} budget, ${inr(q.fit.spareBy)} to spare`}
          </p>
        )}
        {q.changes?.map((c) => (
          <p key={c.group} className="mt-1 text-muted">
            {c.group}: {c.from} to {c.to}, saves {inr(c.saves)}
          </p>
        ))}
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {q.lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 py-1.5">
              <span>{l.label}</span>
              <span className="shrink-0 tabular-nums">{inr(l.price)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (card.type === "item") {
    const i = card.item;
    return (
      <div className={box}>
        <p className="font-medium">
          {i.label} · {inr(i.price)}
        </p>
        <p className="mt-2 text-muted">Includes: {i.includes.join(", ")}</p>
        <p className="mt-1 text-muted">Not included: {i.excludes.join(", ")}</p>
        <p className="mt-2">{i.why}</p>
      </div>
    );
  }
  if (card.type === "booking") {
    const t = card.terms;
    return (
      <div className={box}>
        <p className="font-medium">Booking terms (sample)</p>
        <p className="mt-1">
          Booking amount {inr(t.amount)}, adjusted in the price. {t.refundWindowHours}-hour refund window.
        </p>
      </div>
    );
  }
  return <div className={box}>Sharing is coming soon.</div>;
}
