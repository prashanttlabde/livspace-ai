import { rehydrateQuote } from "@/lib/engine";
import { getGroqClient } from "@/lib/llm/groq";
import { runChat, BUSY_MESSAGE, type ChatMessage } from "@/lib/llm/chat";
import { appOrigin } from "@/lib/share";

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Streams newline-delimited JSON:
 *   {type:"card", card}        as soon as a tool returns (before the reply)
 *   {type:"token", text}       the reply, word by word, only AFTER the guard has approved it
 *   {type:"done", quote, blocked?, error?}
 */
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
    return Response.json({ reply: BUSY_MESSAGE, cards: [], error: "llm_busy" }, { status: 429 });
  }

  const quote = rehydrateQuote(body.quote);
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => {
        try {
          controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        } catch {
          /* the browser went away */
        }
      };
      try {
        const result = await runChat({
          messages,
          quote,
          client: getGroqClient(),
          origin: appOrigin(req.url),
          onCard: (card) => send({ type: "card", card }),
        });
        for (const piece of result.reply.match(/\S+\s*/g) ?? []) {
          send({ type: "token", text: piece });
          await sleep(16);
        }
        send({ type: "done", quote: result.quote, blocked: result.blocked, error: result.error });
      } catch {
        send({ type: "token", text: BUSY_MESSAGE });
        send({ type: "done", error: "llm_error" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
