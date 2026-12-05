import type { Quote } from "@/lib/engine";
import type { Card } from "@/lib/llm/tools";
import QuoteCard from "./QuoteCard";
import { inr } from "@/lib/format";

// Quote and budget cards use QuoteCard. Item, booking and share cards stay simple until Phases 5 and 6.
export default function CardPreview({
  card,
  interactive,
  onOpenLine,
  onAskBudget,
}: {
  card: Card;
  interactive: boolean;
  onOpenLine: (quote: Quote, lineId: string, opener: HTMLElement) => void;
  onAskBudget: () => void;
}) {
  const box = "mt-3 rounded-card border border-line bg-surface p-4 text-sm";
  if (card.type === "quote" || card.type === "budget") {
    return <QuoteCard quote={card.quote} interactive={interactive} onOpenLine={onOpenLine} onAskBudget={onAskBudget} />;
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
