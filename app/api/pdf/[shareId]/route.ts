import { getQuote, SHARE_ID_RE } from "@/lib/db/neon";
import { buildQuotePdf } from "@/lib/pdf/quotePdf";

export async function GET(_req: Request, ctx: RouteContext<"/api/pdf/[shareId]">) {
  const { shareId } = await ctx.params;
  if (!SHARE_ID_RE.test(shareId)) return new Response("Not found", { status: 404 });
  const quote = await getQuote(shareId);
  if (!quote) return new Response("Not found", { status: 404 });
  const bytes = await buildQuotePdf(quote);
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="sample-quote.pdf"',
      "cache-control": "private, max-age=300",
    },
  });
}
