"use client";

import type { Quote } from "@/lib/engine";
import type { Card } from "@/lib/llm/tools";
import { inr } from "@/lib/format";
import { localizeLine } from "@/lib/i18n";
import BudgetPanel from "./BudgetPanel";
import QuoteCard from "./QuoteCard";
import ShareLinksCard from "./ShareLinksCard";
import { useT } from "./useT";

// Quote cards use QuoteCard, budget cards use BudgetPanel. Item and booking cards stay simple.
export default function CardPreview({
  card,
  interactive,
  onOpenLine,
  onAskBudget,
  quote,
  onApplyFit,
  onReset,
  onBudgetSet,
}: {
  card: Card;
  interactive: boolean;
  onOpenLine: (quote: Quote, lineId: string, opener: HTMLElement) => void;
  onAskBudget: () => void;
  /** The quote currently applied in the chat. */
  quote: Quote | undefined;
  onApplyFit: (proposal: Quote) => void;
  onReset: () => void;
  onBudgetSet: (budget: number) => void;
}) {
  const { t, lang } = useT();
  const box = "mt-3 rounded-card border border-line bg-surface p-4 text-sm";
  if (card.type === "quote") {
    return <QuoteCard quote={card.quote} interactive={interactive} onOpenLine={onOpenLine} onAskBudget={onAskBudget} onReset={onReset} />;
  }
  if (card.type === "budget") {
    return <BudgetPanel original={card.original} initial={card.proposal} current={quote} interactive={interactive} onApply={onApplyFit} onReset={onReset} onBudgetSet={onBudgetSet} />;
  }
  if (card.type === "item") {
    const i = card.item;
    const line = quote?.lines.find((l) => l.id === i.lineId);
    const loc = line ? localizeLine(line, lang) : { name: i.label, sub: "", includes: i.includes, excludes: i.excludes, why: i.why };
    return (
      <div className={box}>
        <p className="font-medium">
          {line && line.group in t.group ? `${loc.name}: ${loc.sub}` : loc.name} · {inr(i.price)}
        </p>
        <p className="mt-2 text-muted">{t.includes}: {loc.includes.join(", ")}</p>
        <p className="mt-1 text-muted">{t.notIncluded}: {loc.excludes.join(", ")}</p>
        <p className="mt-2">{loc.why}</p>
      </div>
    );
  }
  if (card.type === "booking") {
    const b = card.terms;
    return (
      <div className={box}>
        <p className="font-medium">{t.bookingTitle}</p>
        <p className="mt-1">{t.bookingText(inr(b.amount), b.refundWindowHours)}</p>
      </div>
    );
  }
  return <ShareLinksCard share={card.share} />;
}
