export * from "./types";
export { buildQuote, couldChange, resolveInputs, multiplier, linePrice, optionPrice } from "./quote";
export { fitToBudget, originalOf, refit, rehydrateQuote } from "./fit";
export { explainItem, bookingTerms } from "./explain";
export { cityTier, RATE_CARD, FIXED, BOOKING, REFERENCE_AREA } from "./ratecard";
import { REFERENCE_AREA } from "./ratecard";
/** Typical carpet area (sqft) used when a customer does not know theirs. */
export const REFERENCE_AREA_FOR = (bhk: 1 | 2 | 3): number => REFERENCE_AREA[bhk] ?? 850;
