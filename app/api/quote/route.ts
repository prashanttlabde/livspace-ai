import { buildQuote, REFERENCE_AREA_FOR } from "@/lib/engine";

// No LLM here: the quick-reply buttons call the engine directly.
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  try {
    const bhk = Math.round(Number(body.bhk)) as 1 | 2 | 3;
    const area = body.carpetAreaSqft === undefined ? REFERENCE_AREA_FOR(bhk) : Number(body.carpetAreaSqft);
    const quote = buildQuote({
      city: typeof body.city === "string" ? body.city.slice(0, 60) : "",
      bhk,
      carpetAreaSqft: area,
      scope: typeof body.scope === "object" && body.scope ? (body.scope as never) : undefined,
    });
    return Response.json({ quote });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "bad_input" }, { status: 400 });
  }
}
