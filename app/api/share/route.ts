import { rehydrateQuote } from "@/lib/engine";
import { dbConfigured, saveQuote } from "@/lib/db/neon";
import { parseLang } from "@/lib/i18n";
import { appOrigin, buildLinks } from "@/lib/share";

// Tiny in-memory limiter so nobody can fill the free database by looping (per server instance).
const hits = new Map<string, number[]>();
function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 1000) hits.clear();
  return recent.length > 10;
}

export async function POST(req: Request) {
  if (!dbConfigured()) return Response.json({ error: "share_unavailable" }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) return Response.json({ error: "too_many" }, { status: 429 });

  let body: { quote?: unknown; lang?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  // Never trust the browser's numbers: rebuild the quote from its inputs before saving.
  const quote = rehydrateQuote(body.quote);
  if (!quote) return Response.json({ error: "bad_quote" }, { status: 400 });

  try {
    const shareId = await saveQuote(quote);
    return Response.json(buildLinks(quote, shareId, appOrigin(req.url), parseLang(body.lang)));
  } catch {
    return Response.json({ error: "save_failed" }, { status: 500 });
  }
}
