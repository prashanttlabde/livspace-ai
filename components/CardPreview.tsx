import type { Quote } from "@/lib/engine";
import type { Card } from "@/lib/llm/tools";
import BudgetPanel from "./BudgetPanel";
import QuoteCard from "./QuoteCard";
import ShareLinksCard from "./ShareLinksCard";
import { inr } from "@/lib/format";

// Quote cards use QuoteCard, budget cards use BudgetPanel. Item and booking cards stay simple.
export default function CardPreview({
  card,
  interactive,
  onOpenLine,
  onAskBudget,
  quote,
  onApplyFit,
  onReset,
}: {
  card: Card;
  interactive: boolean;
  onOpenLine: (quote: Quote, lineId: string, opener: HTMLElement) => void;
  onAskBudget: () => void;
  /** The quote currently applied in the chat. */
  quote: Quote | undefined;
  onApplyFit: (proposal: Quote) => void;
  onReset: () => void;
}) {
  const box = "mt-3 rounded-card border border-line bg-surface p-4 text-sm";
  if (card.type === "quote") {
    return <QuoteCard quote={card.quote} interactive={interactive} onOpenLine={onOpenLine} onAskBudget={onAskBudget} onReset={onReset} />;
  }
  if (card.type === "budget") {
    return <BudgetPanel original={card.original} initial={card.proposal} current={quote} interactive={interactive} onApply={onApplyFit} onReset={onReset} />;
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
  return <ShareLinksCard share={card.share} />;
}
