import {
  AREA_FACTOR_MAX, AREA_FACTOR_MIN, BHK_FACTOR, CITY_FACTOR, FIXED, GROUP_TITLE,
  GST_RATE, RATE_CARD, REFERENCE_AREA, ROUND_TO, cityTier,
} from "./ratecard";
import {
  GROUPS, type CouldChangeReason, type Group, type Quote, type QuoteInputs,
  type QuoteLine, type ResolvedInputs, type Tier, TIERS,
} from "./types";

export function resolveInputs(input: QuoteInputs): ResolvedInputs {
  if (![1, 2, 3].includes(input.bhk)) throw new Error("bhk must be 1, 2 or 3");
  const area = input.carpetAreaSqft;
  if (!Number.isFinite(area) || area < 300 || area > 5000) {
    throw new Error("carpetAreaSqft must be between 300 and 5000");
  }
  if (!input.city || !input.city.trim()) throw new Error("city is required");
  const scope = {} as ResolvedInputs["scope"];
  const options = {} as ResolvedInputs["options"];
  for (const g of GROUPS) {
    scope[g] = input.scope?.[g] ?? true;
    const t = input.options?.[g] ?? "standard";
    if (!TIERS.includes(t)) throw new Error(`unknown option for ${g}`);
    options[g] = t;
  }
  if (!GROUPS.some((g) => scope[g])) throw new Error("choose at least one item in scope");
  return { city: input.city.trim(), bhk: input.bhk, carpetAreaSqft: area, scope, style: input.style, options };
}

/** Combined BHK x area x city multiplier for this home. */
export function multiplier(inputs: ResolvedInputs): number {
  const areaRaw = inputs.carpetAreaSqft / REFERENCE_AREA[inputs.bhk];
  const area = Math.min(AREA_FACTOR_MAX, Math.max(AREA_FACTOR_MIN, areaRaw));
  return BHK_FACTOR[inputs.bhk] * area * CITY_FACTOR[cityTier(inputs.city)];
}

/** All-in line price: base x multiplier x (1 + GST), rounded to the nearest 500. */
export function linePrice(base: number, inputs: ResolvedInputs): number {
  return Math.round((base * multiplier(inputs) * (1 + GST_RATE)) / ROUND_TO) * ROUND_TO;
}

export function optionPrice(group: Group, tier: Tier, inputs: ResolvedInputs): number {
  return linePrice(RATE_CARD[group][tier].base, inputs);
}

/** Could-change ceiling: 5% of total (to nearest 1,000), split 40/60 into two named reasons. */
export function couldChange(total: number): Quote["couldChange"] {
  const max = Math.round((total * 0.05) / 1000) * 1000;
  const first = Math.round((max * 0.4) / 1000) * 1000;
  const reasons: CouldChangeReason[] = [
    {
      name: "Walls differ from the plan",
      max: first,
      text: "If re-measuring the site shows walls or sizes differ from the plan, a few items may need small changes. You see the new figure before any work is done.",
    },
    {
      name: "Hidden damage behind walls",
      max: max - first,
      text: "If damage such as seepage or faulty wiring is found when a wall is opened, we share photos and ask for your approval first.",
    },
  ];
  return { max, reasons };
}

export function buildQuote(input: QuoteInputs, id: string = crypto.randomUUID()): Quote {
  const inputs = resolveInputs(input);
  const lines: QuoteLine[] = [];
  for (const g of GROUPS) {
    if (!inputs.scope[g]) continue;
    const tier = inputs.options[g];
    const o = RATE_CARD[g][tier];
    lines.push({
      id: g, group: g, optionId: `${g}:${tier}`, tier, label: `${GROUP_TITLE[g]}: ${o.label}`,
      price: linePrice(o.base, inputs), status: "locked",
      includes: o.includes, excludes: o.excludes, why: o.why,
    });
  }
  for (const f of ["civil", "installation"] as const) {
    const item = FIXED[f];
    lines.push({
      id: f, group: f, optionId: f, label: item.label, price: linePrice(item.base, inputs),
      status: item.status, includes: item.includes, excludes: item.excludes, why: item.why,
    });
  }
  const total = lines.reduce((s, l) => s + l.price, 0);
  const cc = couldChange(total);
  return { id, inputs, lines, total, locked: total - cc.max, couldChange: cc };
}
