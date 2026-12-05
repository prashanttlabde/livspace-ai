import {
  asksForDiscount, checkNumbers, collectNumbers, discountRefusal, hasDevanagari,
  numberFallback, promisesDiscount, userNumbers,
} from "../guard";
import { ASKED_DETAIL, cleanReply, formatFallback } from "../guard/clean";
import type { Quote } from "../engine";
import { getDict, type Lang } from "../i18n";
import { RETRY_NOTE, quoteNote, systemPrompt } from "./prompts";
import { TOOLS, compactQuote, runTool, type Card, type ToolState } from "./tools";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** Messages in the OpenAI-compatible shape that Groq uses. */
export type WireMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[] }
  | { role: "tool"; tool_call_id: string; content: string };

export interface AssistantTurn {
  content: string | null;
  toolCalls: { id: string; name: string; arguments: string }[];
}

export interface ChatClient {
  complete(args: { messages: WireMessage[]; tools: typeof TOOLS }): Promise<AssistantTurn>;
}

export type ChatError = "llm_busy" | "llm_error" | "llm_unavailable";

/** What happened inside a turn. Engine data and tool names only. The route sends it only to eval sessions. */
export interface ChatTrace {
  tools: { name: string; args: unknown; result: unknown }[];
  /** True when a fixed refusal answered without calling the model. */
  routed?: "discount_ask";
}

export interface ChatResult {
  reply: string;
  cards: Card[];
  /** The latest quote, for the browser to keep and send back next turn. */
  quote?: Quote;
  blocked?: "numbers" | "discount" | "discount_ask" | "format";
  error?: ChatError;
  trace: ChatTrace;
}

const MAX_TOOL_ROUNDS = 4;

export const BUSY_MESSAGE = getDict("en").busy;

function errorKind(e: unknown): ChatError {
  const status = (e as { status?: number })?.status;
  return status === 429 ? "llm_busy" : "llm_error";
}

export async function runChat(opts: {
  messages: ChatMessage[];
  quote?: Quote;
  client: ChatClient | null;
  /** Called as soon as a tool returns a card, so the route can stream it before the reply. */
  onCard?: (card: Card) => void;
  /** Public address of this app, for share links. */
  origin?: string;
  /** Language chosen in the app. */
  lang?: Lang;
}): Promise<ChatResult> {
  const { messages } = opts;
  const clean = (t: string) => t.replace(/\*\*|__|`/g, "").replace(/₹\s+(?=[\d०-९])/g, "₹");
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const hindi = opts.lang === "hi" || hasDevanagari(lastUser);
  const busyText = getDict(hindi ? "hi" : "en").busy;
  const state: ToolState = { quote: opts.quote, origin: opts.origin, lang: opts.lang };
  const cards: Card[] = [];
  const trace: ChatTrace = { tools: [] };
  const done = (r: Omit<ChatResult, "cards" | "quote" | "trace">): ChatResult => ({ ...r, cards, quote: state.quote, trace });

  // Discount asks never reach the LLM: the refusal is fixed and safe.
  if (asksForDiscount(lastUser)) {
    trace.routed = "discount_ask";
    return done({ reply: discountRefusal(hindi), blocked: "discount_ask" });
  }
  if (!opts.client) return done({ reply: busyText, error: "llm_unavailable" });

  const wire: WireMessage[] = [{ role: "system", content: systemPrompt(hindi ? "hi" : "en") }];
  const toolNumbers = new Set<number>();
  // F1: if the customer already has a quote, say so. Its amounts come from the engine, so they count as sourced.
  if (state.quote) {
    wire.push({ role: "system", content: quoteNote(state.quote) });
    collectNumbers(compactQuote(state.quote), toolNumbers);
    for (const r of state.quote.couldChange.reasons) collectNumbers(r.max, toolNumbers);
  }
  wire.push(...messages);
  const customerNumbers = userNumbers(messages.filter((m) => m.role === "user").map((m) => m.content));

  // Runs the model (and any tool calls) until it gives a plain text reply.
  async function step(): Promise<string> {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const useTools = round < MAX_TOOL_ROUNDS;
      const turn = await opts.client!.complete({ messages: wire, tools: useTools ? TOOLS : ([] as unknown as typeof TOOLS) });
      if (!turn.toolCalls.length || !useTools) return clean(turn.content ?? "").trim();
      wire.push({
        role: "assistant",
        content: turn.content,
        tool_calls: turn.toolCalls.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: c.arguments } })),
      });
      for (const call of turn.toolCalls) {
        const out = await runTool(call.name, call.arguments, state);
        collectNumbers(out.result, toolNumbers);
        let parsedArgs: unknown = call.arguments;
        try {
          parsedArgs = JSON.parse(call.arguments || "{}");
        } catch {
          /* keep the raw text */
        }
        trace.tools.push({ name: call.name, args: parsedArgs, result: out.result });
        if (out.card) {
          cards.push(out.card);
          opts.onCard?.(out.card);
        }
        wire.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(out.result) });
      }
    }
    return "";
  }

  try {
    let reply = await step();
    let formatRetried = false;
    const detail = ASKED_DETAIL.test(lastUser);
    for (let attempt = 0; ; attempt++) {
      // Remove leaked thinking, repeats and extra questions. One retry if the reply was mostly that.
      const cleaned = cleanReply(reply, { detail });
      reply = cleaned.text;
      if (!reply || cleaned.mostlyLeak) {
        if (formatRetried) return done({ reply: formatFallback(hindi), blocked: "format" });
        formatRetried = true;
        wire.push({ role: "system", content: "Reply with ONLY the final message to the customer: short, plain, one question at a time. No notes to yourself." });
        reply = await step();
        attempt--;
        continue;
      }
      if (promisesDiscount(reply)) return done({ reply: discountRefusal(hindi), blocked: "discount" });
      const check = checkNumbers(reply, new Set([...toolNumbers, ...customerNumbers]));
      if (check.ok) return done({ reply });
      if (attempt >= 1) return done({ reply: numberFallback(hindi), blocked: "numbers" });
      // One retry: tell the model what was wrong and let it call a tool or drop the amount.
      wire.push({ role: "assistant", content: reply });
      wire.push({ role: "system", content: RETRY_NOTE(check.unsourced) });
      reply = await step();
    }
  } catch (e) {
    console.warn("chat: llm failure", (e as { status?: number })?.status ?? "unknown");
    return done({ reply: busyText, error: errorKind(e) });
  }
}
