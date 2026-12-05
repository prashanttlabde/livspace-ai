import type { Quote } from "./engine";
import { inr } from "./format";

export interface ShareLinks {
  shareId: string;
  url: string;
  whatsappUrl: string;
  pdfUrl: string;
}

/** Short summary for the WhatsApp message. Every number comes straight from the quote. */
export function shareSummary(quote: Quote, url: string): string {
  const { bhk, city } = quote.inputs;
  return [
    `Sample interior quote for a ${bhk}BHK in ${city}: ${inr(quote.total)} all-in (${inr(quote.locked)} locked, up to ${inr(quote.couldChange.max)} could change).`,
    `See the details: ${url}`,
    "Sample prices for a student project. Not a Livspace quote.",
  ].join("\n");
}

export const whatsappLink = (quote: Quote, url: string): string =>
  `https://wa.me/?text=${encodeURIComponent(shareSummary(quote, url))}`;

/** Where the app lives: the configured public URL, else the origin of this request. */
export function appOrigin(requestUrl: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  return configured || new URL(requestUrl).origin;
}

export function buildLinks(quote: Quote, shareId: string, origin: string): ShareLinks {
  const url = `${origin}/q/${shareId}`;
  return { shareId, url, whatsappUrl: whatsappLink(quote, url), pdfUrl: `${origin}/api/pdf/${shareId}` };
}
