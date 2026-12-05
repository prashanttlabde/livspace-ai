import { getQuote, SHARE_ID_RE } from "@/lib/db/neon";
import { buildQuotePdf } from "@/lib/pdf/quotePdf";
import { parseLang } from "@/lib/i18n";
import { logEvent } from "@/lib/db/events";

export async function GET(req: Request, ctx: RouteContext<"/api/pdf/[shareId]">) {
  const { shareId } = await ctx.params;
  if (!SHARE_ID_RE.test(shareId)) return new Response("Not found", { status: 404 });
  const quote = await getQuote(shareId);
  if (!quote) return new Response("Not found", { status: 404 });
  const lang = parseLang(new URL(req.url).searchParams.get("lang"));
  const bytes = await buildQuotePdf(quote, lang);
  await logEvent(undefined, "pdf_downloaded", { lang, total: quote.total });
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="sample-quote.pdf"',
      "cache-control": "private, max-age=300",
    },
  });
}
