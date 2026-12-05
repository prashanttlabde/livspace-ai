import Groq from "groq-sdk";
import type { AssistantTurn, ChatClient } from "./chat";

const DEFAULT_MODEL = "llama-3.3-70b-versatile";

/** Returns null when no key is set; the app then runs on buttons only. */
export function getGroqClient(): ChatClient | null {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  const groq = new Groq({ apiKey, maxRetries: 1, timeout: 20000 });

  return {
    async complete({ messages, tools }): Promise<AssistantTurn> {
      const res = await groq.chat.completions.create({
        model,
        messages: messages as Groq.Chat.ChatCompletionMessageParam[],
        ...(tools.length ? { tools, tool_choice: "auto" as const } : {}),
        temperature: 0.2,
        max_tokens: 500,
      });
      const m = res.choices[0]?.message;
      return {
        content: m?.content ?? null,
        toolCalls: (m?.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function.name, arguments: c.function.arguments })),
      };
    },
  };
}
