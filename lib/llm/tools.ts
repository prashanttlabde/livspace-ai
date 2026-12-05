import {
  bookingTerms, buildQuote, explainItem, GROUPS, originalOf, refit,
  type ItemExplanation, type BookingTerms, type Quote, type QuoteInputs,
} from "../engine";
import { dbConfigured, saveQuote } from "../db/neon";
import { buildLinks, type ShareLinks } from "../share";

// JSON schemas the LLM sees (OpenAI-compatible, which Groq uses).
export const TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "create_quote",
      description: "Build a sample quote. Needs city, bhk and carpet area.",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string" },
          bhk: { type: "integer", enum: [1, 2, 3] },
          carpetAreaSqft: { type: "number" },
          scope: {
            type: "object",
            description: "Items to include; omit for all",
            properties: Object.fromEntries(GROUPS.map((g) => [g, { type: "boolean" }])),
          },
          style: { type: "string" },
        },
        required: ["city", "bhk", "carpetAreaSqft"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_quote",
      description: "Get the current quote figures.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "explain_item",
      description: "Explain one line of the current quote.",
      parameters: {
        type: "object",
        properties: {
          lineId: { type: "string", enum: [...GROUPS, "civil", "installation"] },
        },
        required: ["lineId"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "fit_to_budget",
      description: "Propose changes that fit the quote to a budget in rupees (leaner options, never a discount). Does not apply them.",
      parameters: {
        type: "object",
        properties: { budget: { type: "number", description: "Rupees, e.g. 550000" } },
        required: ["budget"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "booking_terms",
      description: "Get the sample booking terms.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_and_share",
      description: "Save the current quote and create a share link, PDF and WhatsApp link.",
      parameters: { type: "object", properties: {} },
    },
  },
];

export type Card =
  | { type: "quote"; quote: Quote }
  /** A proposal only. The browser applies it when the customer taps "Apply these changes". */
  | { type: "budget"; original: Quote; proposal: Quote }
  | { type: "item"; item: ItemExplanation }
  | { type: "booking"; terms: BookingTerms }
  /** `share` is null when sharing is not switched on (no database). */
  | { type: "share"; share: ShareLinks | null };

export interface ToolOutcome {
  /** What the LLM sees. Every number in here counts as "sourced". */
  result: unknown;
  card?: Card;
}

export interface ToolState {
  quote?: Quote;
  /** Public address of this app, used to build share links. */
  origin?: string;
  lang?: "en" | "hi";
}

export function compactQuote(q: Quote) {
  return {
    home: `${q.inputs.bhk}BHK in ${q.inputs.city}, ${q.inputs.carpetAreaSqft} sqft`,
    total: q.total,
    locked: q.locked,
    couldChange: { max: q.couldChange.max, reasons: q.couldChange.reasons.map((r) => ({ name: r.name, max: r.max })) },
    lines: q.lines.map((l) => ({ id: l.id, label: l.label, price: l.price, status: l.status })),
    originalTotal: q.originalTotal,
    fit: q.fit,
    changes: q.changes?.map((c) => ({ group: c.group, from: c.from, to: c.to, saves: c.saves })),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const NO_QUOTE = { error: "There is no quote yet. Ask the customer for city, home type (BHK) and carpet area first." };

/** Run one tool. Mutates `state.quote` when a tool changes the quote. Never throws. */
export async function runTool(name: string, rawArgs: string, state: ToolState): Promise<ToolOutcome> {
  let args: unknown = {};
  try {
    args = rawArgs && rawArgs.trim() ? JSON.parse(rawArgs) : {};
  } catch {
    return { result: { error: "Arguments were not valid JSON." } };
  }
  if (!isObj(args)) return { result: { error: "Arguments must be an object." } };

  try {
    switch (name) {
      case "create_quote": {
        const scope: QuoteInputs["scope"] = {};
        if (isObj(args.scope)) for (const g of GROUPS) if (typeof args.scope[g] === "boolean") scope[g] = args.scope[g] as boolean;
        const quote = buildQuote({
          city: typeof args.city === "string" ? args.city.slice(0, 60) : "",
          bhk: Math.round(Number(args.bhk)) as 1 | 2 | 3,
          carpetAreaSqft: Number(args.carpetAreaSqft),
          scope,
          style: typeof args.style === "string" ? args.style.slice(0, 30) : undefined,
        });
        state.quote = quote;
        return { result: compactQuote(quote), card: { type: "quote", quote } };
      }
      case "get_quote": {
        if (!state.quote) return { result: NO_QUOTE };
        return { result: compactQuote(state.quote) };
      }
      case "explain_item": {
        if (!state.quote) return { result: NO_QUOTE };
        const item = explainItem(state.quote, String(args.lineId));
        if (!item) return { result: { error: "Unknown lineId for this quote." } };
        return { result: item, card: { type: "item", item } };
      }
      case "fit_to_budget": {
        if (!state.quote) return { result: NO_QUOTE };
        const budget = Number(args.budget);
        if (!Number.isFinite(budget) || budget < 50000 || budget > 50000000) {
          return { result: { error: "Budget must be between 50,000 and 5,00,00,000 rupees. Ask the customer to confirm it." } };
        }
        const original = originalOf(state.quote);
        const proposal = refit(state.quote, budget);
        const needsChanges = original.total > budget;
        const note = !needsChanges
          ? "The quote is already within budget. No changes are needed."
          : proposal.fit && proposal.fit.overBy > 0
            ? "Even the leanest options stay over budget. Say so honestly and offer a human designer. This is only a proposal: tell the customer to tap Apply these changes."
            : "This is only a proposal. Tell the customer to tap Apply these changes. Never say it was applied.";
        return {
          result: {
            budget,
            originalTotal: original.total,
            proposal: {
              total: proposal.total,
              overBy: proposal.fit?.overBy ?? 0,
              spareBy: proposal.fit?.spareBy ?? 0,
              changes: proposal.changes?.map((c) => ({ group: c.group, from: c.from, to: c.to, saves: c.saves })),
            },
            note,
          },
          card: { type: "budget", original, proposal },
        };
      }
      case "booking_terms": {
        const terms = bookingTerms();
        return { result: terms, card: { type: "booking", terms } };
      }
      case "save_and_share": {
        if (!state.quote) return { result: NO_QUOTE };
        if (!dbConfigured()) {
          return {
            result: { available: false, message: "Sharing is not switched on in this demo. Tell the customer, and offer a human designer." },
            card: { type: "share", share: null },
          };
        }
        const shareId = await saveQuote(state.quote);
        const links = buildLinks(state.quote, shareId, state.origin ?? "", state.lang ?? "en");
        return {
          result: { available: true, url: links.url, total: state.quote.total, note: "The link is ready. Buttons for PDF, WhatsApp and copy are shown under your reply." },
          card: { type: "share", share: links },
        };
      }
      default:
        return { result: { error: `Unknown tool ${name}.` } };
    }
  } catch (e) {
    return { result: { error: e instanceof Error ? e.message : "Tool failed." } };
  }
}
