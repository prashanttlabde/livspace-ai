import Groq from "groq-sdk";
import type { ChatCompletionCreateParamsNonStreaming } from "groq-sdk/resources/chat/completions";
import type { AssistantTurn, ChatClient } from "./chat";

const DEFAULT_MODEL = "openai/gpt-oss-120b";
const MAX_WAIT_MS = 12000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Seconds Groq asks us to wait after a 429, if it says. */
function retryAfterMs(e: unknown): number {
  const h = (e as { headers?: unknown })?.headers as
    | { get?: (k: string) => string | null; [k: string]: unknown }
    | undefined;
  const raw = h?.get?.("retry-after") ?? (h?.["retry-after"] as string | undefined);
  const s = Number(raw);
  return Number.isFinite(s) && s > 0 ? s * 1000 : 2000;
}

/** Returns null when no key is set; the app then runs on buttons only. */
export function getGroqClient(): ChatClient | null {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  const groq = new Groq({ apiKey, maxRetries: 0, timeout: 20000 });
  const isReasoningModel = model.startsWith("openai/gpt-oss");

  return {
    async complete({ messages, tools }): Promise<AssistantTurn> {
      const params = {
        model,
        messages: messages as Groq.Chat.ChatCompletionMessageParam[],
        ...(tools.length ? { tools, tool_choice: "auto" as const } : {}),
        temperature: 0.2,
        max_tokens: 800,
        // Reasoning tokens count against the free-tier limit, so keep thinking short.
        ...(isReasoningModel ? { reasoning_effort: "low", include_reasoning: false } : {}),
      } as ChatCompletionCreateParamsNonStreaming;

      let res;
      try {
        res = await groq.chat.completions.create(params);
      } catch (e) {
        // One short wait and retry on a rate limit. A long wait means give up (buttons still work).
        const wait = (e as { status?: number })?.status === 429 ? retryAfterMs(e) : Infinity;
        if (wait > MAX_WAIT_MS) throw e;
        await sleep(wait);
        res = await groq.chat.completions.create(params);
      }
      const m = res.choices[0]?.message;
      return {
        content: m?.content ?? null,
        toolCalls: (m?.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function.name, arguments: c.function.arguments })),
      };
    },
  };
}
