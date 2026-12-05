import { RATE_CARD } from "./ratecard";
import { buildQuote, optionPrice } from "./quote";
import { GROUPS, TIERS, type Group, type Quote, type QuoteChange, type ResolvedInputs, type Tier } from "./types";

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

  const changes = computeChanges(quote.inputs, startTier, options);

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

function computeChanges(
  inputs: ResolvedInputs,
  startTier: Record<Group, Tier>,
  options: Record<Group, Tier>,
): QuoteChange[] {
  const changes: QuoteChange[] = [];
  for (const g of GROUPS) {
    if (!inputs.scope[g] || startTier[g] === options[g]) continue;
    changes.push({
      group: g,
      from: RATE_CARD[g][startTier[g]].label,
      to: RATE_CARD[g][options[g]].label,
      fromTier: startTier[g],
      toTier: options[g],
      saves: optionPrice(g, startTier[g], inputs) - optionPrice(g, options[g], inputs),
    });
  }
  return changes;
}

/** The quote as it was before any budget-fit (same inputs, original options). No fit info. */
export function originalOf(quote: Quote): Quote {
  const options = { ...quote.inputs.options };
  for (const c of quote.changes ?? []) {
    if (quote.inputs.scope[c.group]) options[c.group] = c.fromTier;
  }
  return buildQuote({ ...quote.inputs, options }, quote.id);
}

/** Fit to a budget starting from the ORIGINAL quote, so a higher budget can restore items. */
export function refit(quote: Quote, budget: number): Quote {
  return fitToBudget(originalOf(quote), budget);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/**
 * The browser sends back the quote it is showing. Never trust its numbers:
 * rebuild everything from the inputs (and which tiers were changed), so every
 * price, total, saving and gap comes from the engine again.
 * Returns undefined if the input is not a usable quote.
 */
export function rehydrateQuote(raw: unknown): Quote | undefined {
  try {
    if (!isRecord(raw) || !isRecord(raw.inputs)) return undefined;
    const id = typeof raw.id === "string" ? raw.id.slice(0, 64) : undefined;
    const base = buildQuote(raw.inputs as never, id);
    const startTier = { ...base.inputs.options };
    let touched = false;
    if (Array.isArray(raw.changes)) {
      for (const c of raw.changes) {
        if (!isRecord(c)) continue;
        const g = c.group as Group;
        const t = c.fromTier as Tier;
        if (GROUPS.includes(g) && TIERS.includes(t) && base.inputs.scope[g] && t !== base.inputs.options[g]) {
          startTier[g] = t;
          touched = true;
        }
      }
    }
    const budget = isRecord(raw.fit) && typeof raw.fit.budget === "number" ? Math.round(raw.fit.budget) : undefined;
    if (!touched && budget === undefined) return base;
    const original = touched ? buildQuote({ ...base.inputs, options: startTier }, base.id) : base;
    const validBudget = budget !== undefined && Number.isFinite(budget) && budget > 0 ? budget : undefined;
    return {
      ...base,
      originalTotal: touched ? original.total : undefined,
      changes: touched ? computeChanges(base.inputs, startTier, base.inputs.options) : undefined,
      fit: validBudget
        ? { budget: validBudget, overBy: Math.max(0, base.total - validBudget), spareBy: Math.max(0, validBudget - base.total) }
        : undefined,
    };
  } catch {
    return undefined;
  }
}
