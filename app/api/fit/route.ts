import { fitToBudget, rehydrateQuote } from "@/lib/engine";

export async function POST(req: Request) {
  let body: { quote?: unknown; budget?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  const quote = rehydrateQuote(body.quote);
  const budget = Number(body.budget);
  if (!quote) return Response.json({ error: "bad_quote" }, { status: 400 });
  if (!Number.isFinite(budget) || budget < 50000 || budget > 50000000) {
    return Response.json({ error: "Budget must be between 50,000 and 5,00,00,000 rupees." }, { status: 400 });
  }
  return Response.json({ quote: fitToBudget(quote, budget) });
}
