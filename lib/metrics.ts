// Metrics for the demo page. Pure functions over event rows, so they are easy to test.
import type { EventType } from "./events";

export interface EventRow {
  session_id: string;
  type: string;
  meta: Record<string, unknown> | null;
}

export interface Metrics {
  totalEvents: number;
  sessions: number;
  counts: Record<EventType, number>;
  chatsOpened: number;
  quotes: number;
  /** Share of chats (sessions) that reached a quote, 0..1, or null when there are no chats. */
  chatToQuoteRate: number | null;
  /** Share of quote sessions that set a budget. */
  budgetRate: number | null;
  /** Share of applied budget fits that ended at or under budget. */
  withinBudgetRate: number | null;
  /** WhatsApp shares plus PDF downloads per quote created. */
  sharesPerQuote: number | null;
  guardBlocks: number;
}

const TYPES: EventType[] = [
  "chat_opened", "entry_chip_clicked", "quote_created", "item_explained", "budget_set", "budget_fit_applied",
  "pdf_downloaded", "whatsapp_shared", "share_page_opened", "booking_terms_viewed", "designer_handoff_clicked",
  "guard_blocked", "llm_error", "language_hindi",
];

const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);

/** Sessions from the eval runner start with this prefix and never count as real use. */
export const EVAL_PREFIX = "eval-";

export function computeMetrics(allRows: EventRow[]): Metrics {
  const rows = allRows.filter((r) => !r.session_id.startsWith(EVAL_PREFIX));
  const counts = Object.fromEntries(TYPES.map((t) => [t, 0])) as Record<EventType, number>;
  const sessions = new Set<string>();
  const sessionsWith = (t: EventType) => new Set(rows.filter((r) => r.type === t).map((r) => r.session_id));
  let fitsApplied = 0;
  let fitsWithin = 0;
  for (const r of rows) {
    if (r.type in counts) counts[r.type as EventType]++;
    if (r.session_id !== "anon") sessions.add(r.session_id);
    if (r.type === "budget_fit_applied") {
      fitsApplied++;
      if (r.meta?.within === true) fitsWithin++;
    }
  }
  const chats = sessionsWith("chat_opened");
  const quoted = sessionsWith("quote_created");
  const budgeted = sessionsWith("budget_set");
  const chatsWithQuote = [...chats].filter((s) => quoted.has(s)).length;
  const quotedWithBudget = [...quoted].filter((s) => budgeted.has(s)).length;
  return {
    totalEvents: rows.length,
    sessions: sessions.size,
    counts,
    chatsOpened: chats.size,
    quotes: counts.quote_created,
    chatToQuoteRate: ratio(chatsWithQuote, chats.size),
    budgetRate: ratio(quotedWithBudget, quoted.size),
    withinBudgetRate: ratio(fitsWithin, fitsApplied),
    sharesPerQuote: ratio(counts.whatsapp_shared + counts.pdf_downloaded, counts.quote_created),
    guardBlocks: counts.guard_blocked,
  };
}
