import { CLIENT_EVENT_TYPES, type EventType } from "@/lib/events";
import { logEvent } from "@/lib/db/events";

const hits = new Map<string, number[]>();
function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 1000) hits.clear();
  return recent.length > 120;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) return new Response(null, { status: 429 });
  let body: { sessionId?: unknown; type?: unknown; meta?: unknown };
  try {
    const text = await req.text();
    if (text.length > 2000) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof body.type !== "string" || !CLIENT_EVENT_TYPES.includes(body.type as EventType)) {
    return new Response(null, { status: 400 });
  }
  await logEvent(typeof body.sessionId === "string" ? body.sessionId : undefined, body.type as EventType, body.meta);
  return new Response(null, { status: 204 });
}
