import { RATE_CARD } from "./ratecard";
import { buildQuote, optionPrice } from "./quote";
import { GROUPS, TIERS, type Group, type Quote, type QuoteChange, type Tier } from "./types";

/**
 * Fit a quote to a budget by moving items to a leaner option. Never changes
 * fixed items, never discounts, never goes above the current total.
 * Greedy rule: take the smallest single step that closes the gap; if none
 * does, take the biggest saving and repeat.
 */
export function fitToBudget(quote: Quote, budgetInput: number): Quote {
  const budget = Math.round(budgetInput);
  if (!Number.isFinite(budget) || budget <= 0) throw new Error("budget must be a positive number");

  const originalTotal = quote.originalTotal ?? quote.total;
  const startTier = {} as Record<Group, Tier>;
  for (const g of GROUPS) {
    startTier[g] = quote.changes?.find((c) => c.group === g)?.fromTier ?? quote.inputs.options[g];
  }

  const options = { ...quote.inputs.options };
  let total = quote.total;

  while (total > budget) {
    const gap = total - budget;
    const steps: { group: Group; next: Tier; saving: number }[] = [];
    for (const g of GROUPS) {
      if (!quote.inputs.scope[g]) continue;
      const idx = TIERS.indexOf(options[g]);
      if (idx >= TIERS.length - 1) continue;
      const next = TIERS[idx + 1];
      const saving = optionPrice(g, options[g], quote.inputs) - optionPrice(g, next, quote.inputs);
      if (saving > 0) steps.push({ group: g, next, saving });
    }
    if (steps.length === 0) break;
    const closing = steps.filter((s) => s.saving >= gap).sort((a, b) => a.saving - b.saving);
    const pick = closing[0] ?? steps.sort((a, b) => b.saving - a.saving)[0];
    options[pick.group] = pick.next;
    total -= pick.saving;
  }

  const fitted = buildQuote({ ...quote.inputs, options }, quote.id);

  const changes: QuoteChange[] = [];
  for (const g of GROUPS) {
    if (!quote.inputs.scope[g] || startTier[g] === options[g]) continue;
    changes.push({
      group: g,
      from: RATE_CARD[g][startTier[g]].label,
      to: RATE_CARD[g][options[g]].label,
      fromTier: startTier[g],
      toTier: options[g],
      saves: optionPrice(g, startTier[g], quote.inputs) - optionPrice(g, options[g], quote.inputs),
    });
  }

  return {
    ...fitted,
    originalTotal,
    changes: changes.length ? changes : undefined,
    fit: {
      budget,
      overBy: Math.max(0, fitted.total - budget),
      spareBy: Math.max(0, budget - fitted.total),
    },
  };
}
