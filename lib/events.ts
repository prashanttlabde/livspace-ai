// Event names and meta rules. No personal data: meta may only hold the numbers, flags and
// short codes listed here. Chat text, names, phones and emails can never get in.

export const EVENT_TYPES = [
  "chat_opened",
  "entry_chip_clicked",
  "quote_created",
  "item_explained",
  "budget_set",
  "budget_fit_applied",
  "pdf_downloaded",
  "whatsapp_shared",
  "share_page_opened",
  "booking_terms_viewed",
  "designer_handoff_clicked",
  "guard_blocked",
  "llm_error",
  "language_hindi",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Events the browser may send. The rest are logged by the server itself. */
export const CLIENT_EVENT_TYPES: readonly EventType[] = [
  "chat_opened",
  "entry_chip_clicked",
  "quote_created",
  "item_explained",
  "budget_set",
  "budget_fit_applied",
  "whatsapp_shared",
  "booking_terms_viewed",
  "designer_handoff_clicked",
  "language_hindi",
];

export const SESSION_RE = /^[A-Za-z0-9-]{8,64}$/;

const NUMBER_KEYS = ["total", "budget", "fittedTotal", "originalTotal", "bhk"];
const BOOLEAN_KEYS = ["within"];
const CODE_KEYS = ["cityTier", "chip", "lineId", "lang", "reason", "source"];
const CODE_RE = /^[A-Za-z0-9_.:-]{1,24}$/;

export type EventMeta = Record<string, number | boolean | string>;

/** Keeps only allowed keys with allowed value shapes. Everything else is dropped. */
export function sanitizeMeta(meta: unknown): EventMeta {
  const out: EventMeta = {};
  if (typeof meta !== "object" || meta === null || Array.isArray(meta)) return out;
  for (const [k, v] of Object.entries(meta)) {
    if (NUMBER_KEYS.includes(k) && typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e10) out[k] = Math.round(v);
    else if (BOOLEAN_KEYS.includes(k) && typeof v === "boolean") out[k] = v;
    else if (CODE_KEYS.includes(k) && typeof v === "string" && CODE_RE.test(v)) out[k] = v;
  }
  return out;
}
