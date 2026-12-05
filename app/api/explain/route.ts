import { explainItem, rehydrateQuote } from "@/lib/engine";

export async function POST(req: Request) {
  let body: { quote?: unknown; lineId?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  const quote = rehydrateQuote(body.quote);
  if (!quote) return Response.json({ error: "bad_quote" }, { status: 400 });
  const item = explainItem(quote, String(body.lineId));
  if (!item) return Response.json({ error: "unknown_line" }, { status: 404 });
  return Response.json({ item });
}
