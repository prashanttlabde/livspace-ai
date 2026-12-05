export const GROUPS = ["kitchen", "wardrobes", "tvUnit", "falseCeiling"] as const;
export type Group = (typeof GROUPS)[number];

// Premium is the richest, lean is the cheapest.
export const TIERS = ["premium", "standard", "lean"] as const;
export type Tier = (typeof TIERS)[number];

export type FixedId = "civil" | "installation";
export type CityTier = "metro" | "tier2" | "tier3";

export type Scope = Record<Group, boolean>;

export interface QuoteInputs {
  city: string;
  bhk: 1 | 2 | 3;
  carpetAreaSqft: number;
  /** Missing groups default to true (included). */
  scope?: Partial<Scope>;
  style?: string;
  /** Chosen option per group. Missing groups default to "standard". */
  options?: Partial<Record<Group, Tier>>;
}

/** Inputs after defaults are filled in. Stored inside every Quote. */
export interface ResolvedInputs {
  city: string;
  bhk: 1 | 2 | 3;
  carpetAreaSqft: number;
  scope: Scope;
  style?: string;
  options: Record<Group, Tier>;
}

export interface QuoteLine {
  /** A group name ("kitchen") or a fixed id ("civil", "installation"). */
  id: Group | FixedId;
  group: Group | FixedId;
  optionId: string;
  tier?: Tier;
  label: string;
  /** Rupees, all-in (includes GST). */
  price: number;
  status: "locked" | "partly";
  includes: string[];
  excludes: string[];
  why: string;
}

export interface CouldChangeReason {
  name: string;
  max: number;
  text: string;
}

export interface QuoteChange {
  group: Group;
  from: string;
  to: string;
  fromTier: Tier;
  toTier: Tier;
  saves: number;
}

export interface FitInfo {
  budget: number;
  /** Rupees above the budget (0 if within). Computed by the engine, never by the LLM. */
  overBy: number;
  /** Rupees left under the budget (0 if over). */
  spareBy: number;
}

export interface Quote {
  id: string;
  inputs: ResolvedInputs;
  lines: QuoteLine[];
  /** All-in total including GST and installation. Equals the sum of the lines. */
  total: number;
  /** total minus the could-change ceiling. */
  locked: number;
  couldChange: { max: number; reasons: CouldChangeReason[] };
  originalTotal?: number;
  changes?: QuoteChange[];
  fit?: FitInfo;
}

export interface ItemExplanation {
  lineId: string;
  label: string;
  price: number;
  status: "locked" | "partly";
  includes: string[];
  excludes: string[];
  why: string;
  /** Other options in the same group, priced for this home. Empty for fixed items. */
  alternatives: { tier: Tier; label: string; price: number; differenceFromCurrent: number }[];
}

export interface BookingTerms {
  amount: number;
  adjustedInPrice: boolean;
  refundWindowHours: number;
  text: string;
  sample: true;
}
