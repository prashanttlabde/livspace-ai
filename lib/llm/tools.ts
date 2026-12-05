import {
  bookingTerms, buildQuote, explainItem, fitToBudget, GROUPS,
  type ItemExplanation, type BookingTerms, type Quote, type QuoteInputs,
} from "../engine";

// JSON schemas the LLM sees (OpenAI-compatible, which Groq uses).
export const TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "create_quote",
      description: "Build a sample all-in quote from the home details. Call only when city, bhk and carpet area are known.",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string", description: "City name, for example Nagpur" },
          bhk: { type: "integer", enum: [1, 2, 3], description: "Home type: 1, 2 or 3 BHK" },
          carpetAreaSqft: { type: "number", description: "Carpet area in square feet" },
          scope: {
            type: "object",
            description: "Which items to include. Omit to include all.",
            properties: Object.fromEntries(GROUPS.map((g) => [g, { type: "boolean" }])),
          },
          style: { type: "string", description: "Optional style, for example modern" },
        },
        required: ["city", "bhk", "carpetAreaSqft"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_quote",
      description: "Return the current quote (total, locked, could-change, lines) so you can state its figures.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "explain_item",
      description: "Explain one line of the current quote: what is included, not included and why it costs this much.",
      parameters: {
        type: "object",
        properties: {
          lineId: { type: "string", enum: [...GROUPS, "civil", "installation"], description: "Which line to explain" },
        },
        required: ["lineId"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "fit_to_budget",
      description: "Fit the current quote to a budget in rupees by moving items to leaner options. Never gives a discount.",
      parameters: {
        type: "object",
        properties: { budget: { type: "number", description: "Budget in rupees, for example 550000" } },
        required: ["budget"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "booking_terms",
      description: "Return the sample booking terms (amount, adjustment, refund window).",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_and_share",
      description: "Save the current quote and get a share link, PDF and WhatsApp link.",
      parameters: { type: "object", properties: {} },
    },
  },
];

export type Card =
  | { type: "quote"; quote: Quote }
  | { type: "budget"; quote: Quote }
  | { type: "item"; item: ItemExplanation }
  | { type: "booking"; terms: BookingTerms }
  | { type: "share"; available: false };

export interface ToolOutcome {
  /** What the LLM sees. Every number in here counts as "sourced". */
  result: unknown;
  card?: Card;
}

export interface ToolState {
  quote?: Quote;
}

function compactQuote(q: Quote) {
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
export function runTool(name: string, rawArgs: string, state: ToolState): ToolOutcome {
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
        const fitted = fitToBudget(state.quote, budget);
        state.quote = fitted;
        const note = fitted.fit && fitted.fit.overBy > 0
          ? "Still over budget even with the leanest options. Say so honestly and offer a human designer."
          : undefined;
        return { result: { ...compactQuote(fitted), note }, card: { type: "budget", quote: fitted } };
      }
      case "booking_terms": {
        const terms = bookingTerms();
        return { result: terms, card: { type: "booking", terms } };
      }
      case "save_and_share": {
        if (!state.quote) return { result: NO_QUOTE };
        return {
          result: { available: false, message: "Sharing is not switched on in this build yet. Tell the customer it is coming soon." },
          card: { type: "share", available: false },
        };
      }
      default:
        return { result: { error: `Unknown tool ${name}.` } };
    }
  } catch (e) {
    return { result: { error: e instanceof Error ? e.message : "Tool failed." } };
  }
}
