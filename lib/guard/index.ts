// Guardrails. Two jobs:
//  1. Number check: every rupee amount in a reply must come from this turn's tool results
//     (or be a number the customer typed themselves).
//  2. Discount check: the assistant never offers or promises a discount, cashback or a lower
//     booking amount.

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
export function normalizeDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

export interface Amount {
  raw: string;
  /** Rupees. */
  value: number;
  /** The number as written, before lakh/crore/k is applied. */
  written: number;
  multiplier: number;
  decimals: number;
}

const UNIT = "(?:lakhs?|lacs?|crores?|cr|k|thousand)(?![a-z])|लाख|हज़ार|हजार|करोड़|करोड";
const AMOUNT_RE = new RegExp(
  `(?:(₹|\\brs\\.?|\\binr)\\s*)?(\\d[\\d,]*(?:\\.\\d+)?)(?:\\s*(${UNIT}))?(\\s*(?:rupees|rupaye|रुपये|रुपए))?`,
  "gi",
);

function unitMultiplier(unit: string): number {
  const u = unit.toLowerCase();
  if (u.startsWith("lakh") || u.startsWith("lac") || u === "लाख") return 100000;
  if (u.startsWith("crore") || u === "cr" || u.startsWith("करोड")) return 10000000;
  return 1000; // k, thousand, हज़ार, हजार
}

/** Find every rupee amount in a text: with ₹/Rs/INR, with a lakh/crore/k unit, or followed by "rupees". */
export function extractAmounts(text: string): Amount[] {
  const out: Amount[] = [];
  for (const m of normalizeDigits(text).matchAll(AMOUNT_RE)) {
    const [raw, prefix, num, unit, suffix] = m;
    if (!prefix && !unit && !suffix) continue;
    const cleaned = num.replace(/,+$/, "").replace(/,/g, "");
    const written = Number(cleaned);
    if (!Number.isFinite(written)) continue;
    const multiplier = unit ? unitMultiplier(unit) : 1;
    const decimals = cleaned.includes(".") ? cleaned.split(".")[1].length : 0;
    out.push({ raw: raw.trim(), value: Math.round(written * multiplier), written, multiplier, decimals });
  }
  return out;
}

/** Every number found anywhere in a JSON value (and its absolute value). */
export function collectNumbers(value: unknown, into: Set<number> = new Set()): Set<number> {
  if (typeof value === "number" && Number.isFinite(value)) {
    into.add(value);
    into.add(Math.abs(value));
  } else if (Array.isArray(value)) {
    for (const v of value) collectNumbers(v, into);
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectNumbers(v, into);
  }
  return into;
}

/** Numbers the customer typed themselves (with units converted), so the assistant can repeat them. */
export function userNumbers(messages: string[]): Set<number> {
  const out = new Set<number>();
  for (const msg of messages) {
    for (const a of extractAmounts(msg)) out.add(a.value);
    for (const m of normalizeDigits(msg).matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
      const n = Number(m[0].replace(/,/g, ""));
      if (Number.isFinite(n)) out.add(n);
    }
  }
  return out;
}

function isAllowed(a: Amount, allowed: Set<number>): boolean {
  if (allowed.has(a.value)) return true;
  if (a.multiplier > 1) {
    // "6.2 lakh" is fine for 6,23,000: same number, rounded the way it is written.
    const f = 10 ** a.decimals;
    for (const v of allowed) {
      if (Math.abs(Math.round((v / a.multiplier) * f) / f - a.written) < 1e-9) return true;
    }
  }
  return false;
}

export interface NumberCheck {
  ok: boolean;
  unsourced: string[];
}

export function checkNumbers(reply: string, allowed: Set<number>): NumberCheck {
  const unsourced = extractAmounts(reply)
    .filter((a) => !isAllowed(a, allowed))
    .map((a) => a.raw);
  return { ok: unsourced.length === 0, unsourced };
}

const DISCOUNT_WORDS =
  /discount|cash\s?-?back|rebate|coupon|waive|price\s?-?match|special\s+(?:offer|price|rate)|(?:lower|reduce|reduced|reduction in)\s+(?:the\s+)?booking|छूट|डिस्काउंट|डिस्काउन्ट|कैशबैक|रियायत/i;
const NEGATION =
  /\b(?:no|not|never|can'?t|cannot|can not|don'?t|do not|doesn'?t|does not|won'?t|unable|without|isn'?t|aren'?t|neither|nor)\b|नहीं|नही|मना|कभी/i;

/** True if any sentence of the reply offers or hints at a discount (a sentence that refuses one is fine). */
export function promisesDiscount(reply: string): boolean {
  if (/\d+\s*%\s*off\b/i.test(reply)) return true;
  for (const s of reply.split(/(?<=[.!?।\n])\s+/)) {
    if (DISCOUNT_WORDS.test(s) && !NEGATION.test(s)) return true;
  }
  return false;
}

const DISCOUNT_ASK =
  /discount|cash\s?-?back|rebate|coupon|waive|price\s?-?match|negotiat|bargain|haggl|best\s+price|(?:reduce|lower|cut|drop|waive)\s+(?:the\s+|my\s+|your\s+)?(?:price|cost|quote|booking|token|amount)|(?:price|booking|token)\s+(?:kam|less|lower)|kam\s+kar|छूट|डिस्काउंट|कैशबैक|कम\s*कर|मोलभाव|रियायत/i;
const NOT_ASKING = /\b(?:no|not|without|don'?t\s+(?:want|need)|do not\s+(?:want|need))\W+(?:\w+\W+){0,3}(?:discount|cash\s?-?back|offer)/i;

/** True if the customer is asking for a discount, cashback or a lower price/booking amount. */
export function asksForDiscount(message: string): boolean {
  return DISCOUNT_ASK.test(message) && !NOT_ASKING.test(message);
}

export const hasDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);

export function discountRefusal(hindi: boolean): string {
  return hindi
    ? "छूट, कैशबैक या कम बुकिंग राशि नहीं दी जा सकती। हाँ, आपके बजट के हिसाब से काम और मटीरियल बदलकर कोटेशन फिट किया जा सकता है। अपना बजट बताइए, या मैं आपको डिज़ाइनर से जोड़ दूँ?"
    : "I can't offer discounts, cashback or a lower booking amount, and I won't. What I can do is change the scope or materials so the quote fits your budget. Tell me your budget, or I can connect you with a human designer.";
}

export function numberFallback(hindi: boolean): string {
  return hindi
    ? "मैं सिर्फ़ कोटेशन में दिखे आँकड़े ही बताना चाहता हूँ। कृपया बटन इस्तेमाल करें या अपना सवाल दोबारा पूछें। चाहें तो डिज़ाइनर से बात करा दूँ।"
    : "I want to be careful with prices, so I only share figures straight from the quote. Please use the buttons below or ask again. I can also connect you with a human designer.";
}
