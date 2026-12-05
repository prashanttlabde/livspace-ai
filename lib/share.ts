import type { Quote } from "./engine";
import { inr } from "./format";
import { cityLabel, getDict, type Lang } from "./i18n";

export interface ShareLinks {
  shareId: string;
  url: string;
  whatsappUrl: string;
  pdfUrl: string;
}

/** Short summary for the WhatsApp message. Every number comes straight from the quote. */
export function shareSummary(quote: Quote, url: string, lang: Lang = "en"): string {
  const { bhk, city } = quote.inputs;
  return getDict(lang).shareSummary(bhk, cityLabel(city, lang), inr(quote.total), inr(quote.locked), inr(quote.couldChange.max), url);
}

export const whatsappLink = (quote: Quote, url: string, lang: Lang = "en"): string =>
  `https://wa.me/?text=${encodeURIComponent(shareSummary(quote, url, lang))}`;

/** Where the app lives: the configured public URL, else the origin of this request. */
export function appOrigin(requestUrl: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  return configured || new URL(requestUrl).origin;
}

export function buildLinks(quote: Quote, shareId: string, origin: string, lang: Lang = "en"): ShareLinks {
  const q = lang === "hi" ? "?lang=hi" : "";
  const url = `${origin}/q/${shareId}${q}`;
  return { shareId, url, whatsappUrl: whatsappLink(quote, url, lang), pdfUrl: `${origin}/api/pdf/${shareId}${q}` };
}
