import { rehydrateQuote } from "@/lib/engine";
import { getGroqClient } from "@/lib/llm/groq";
import { runChat, type ChatMessage } from "@/lib/llm/chat";

// Allow time for one short rate-limit wait and retry.
export const maxDuration = 30;

const MAX_MESSAGES = 8;
const MAX_CHARS = 600;
const MAX_BODY = 40_000;

// Tiny in-memory limiter to protect the free Groq quota (per server instance, not a security wall).
const hits = new Map<string, number[]>();
function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 1000) hits.clear();
  return recent.length > 20;
}

/** Keep only plain user/assistant text. Anything else (system, tool) from the browser is dropped. */
function cleanMessages(raw: unknown): ChatMessage[] | null {
  if (!Array.isArray(raw)) return null;
  const out: ChatMessage[] = [];
  for (const m of raw.slice(-MAX_MESSAGES)) {
    if (typeof m !== "object" || m === null) continue;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof content !== "string" || !content.trim()) continue;
    out.push({ role, content: content.slice(0, MAX_CHARS) });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out.length && out[out.length - 1].role === "user" ? out : null;
}

export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > MAX_BODY) return Response.json({ error: "too_large" }, { status: 413 });
  let body: { messages?: unknown; quote?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  const messages = cleanMessages(body.messages);
  if (!messages) return Response.json({ error: "bad_messages" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) {
    return Response.json({ reply: "I'm a bit busy. You can still use the buttons below.", cards: [], error: "llm_busy" }, { status: 429 });
  }

  const result = await runChat({
    messages,
    quote: rehydrateQuote(body.quote),
    client: getGroqClient(),
  });
  return Response.json(result);
}
