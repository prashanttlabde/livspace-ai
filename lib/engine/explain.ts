import { BOOKING, RATE_CARD } from "./ratecard";
import { optionPrice } from "./quote";
import { GROUPS, TIERS, type BookingTerms, type ItemExplanation, type Quote } from "./types";

export function explainItem(quote: Quote, lineId: string): ItemExplanation | null {
  const line = quote.lines.find((l) => l.id === lineId);
  if (!line) return null;
  const alternatives: ItemExplanation["alternatives"] = [];
  if (line.tier && (GROUPS as readonly string[]).includes(line.group)) {
    const g = line.group as (typeof GROUPS)[number];
    for (const t of TIERS) {
      if (t === line.tier) continue;
      const price = optionPrice(g, t, quote.inputs);
      alternatives.push({ tier: t, label: RATE_CARD[g][t].label, price, differenceFromCurrent: price - line.price });
    }
  }
  return {
    lineId: line.id, label: line.label, price: line.price, status: line.status,
    includes: line.includes, excludes: line.excludes, why: line.why, alternatives,
  };
}

export function bookingTerms(): BookingTerms {
  return {
    amount: BOOKING.amount,
    adjustedInPrice: true,
    refundWindowHours: BOOKING.refundWindowHours,
    text: `Booking amount is a fixed sum, adjusted in your final price. You can ask for a refund within ${BOOKING.refundWindowHours} hours. These are sample terms for a student project.`,
    sample: true,
  };
}
