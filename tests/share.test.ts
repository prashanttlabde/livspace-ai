import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { buildQuote, fitToBudget } from "@/lib/engine";
import { newShareId, SHARE_ID_RE } from "@/lib/db/neon";
import { buildLinks, shareSummary, whatsappLink } from "@/lib/share";
import { buildQuotePdf } from "@/lib/pdf/quotePdf";
import { inr } from "@/lib/format";
import { runChat, type AssistantTurn, type ChatClient } from "@/lib/llm/chat";

const q = buildQuote({ city: "Nagpur", bhk: 2, carpetAreaSqft: 850 });

describe("share helpers", () => {
  it("makes 10-character ids that look random", () => {
    const ids = new Set(Array.from({ length: 500 }, newShareId));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id).toMatch(SHARE_ID_RE);
  });

  it("summary uses only numbers from the quote and carries the sample label", () => {
    const s = shareSummary(q, "https://x.test/q/Ab3dE9xYz1");
    expect(s).toContain(inr(q.total));
    expect(s).toContain(inr(q.locked));
    expect(s).toContain(inr(q.couldChange.max));
    expect(s).toContain("https://x.test/q/Ab3dE9xYz1");
    expect(s).toContain("Not a Livspace quote");
  });

  it("WhatsApp link is a wa.me link with the encoded summary", () => {
    const link = whatsappLink(q, "https://x.test/q/Ab3dE9xYz1");
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1])).toBe(shareSummary(q, "https://x.test/q/Ab3dE9xYz1"));
  });

  it("builds links from an origin", () => {
    const l = buildLinks(q, "Ab3dE9xYz1", "https://x.test");
    expect(l.url).toBe("https://x.test/q/Ab3dE9xYz1");
    expect(l.pdfUrl).toBe("https://x.test/api/pdf/Ab3dE9xYz1");
  });
});

describe("PDF (Hindi)", () => {
  it("renders a Hindi PDF without crashing (Devanagari shaping)", async () => {
    for (const quote of [q, fitToBudget(q, 400000)]) {
      const bytes = await buildQuotePdf(quote, "hi");
      expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
      expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("PDF", () => {
  it("renders a valid A4 PDF with the rupee sign, for a plain and a fitted quote", async () => {
    for (const quote of [q, fitToBudget(buildQuote({ city: "Mumbai", bhk: 3, carpetAreaSqft: 1300, options: { kitchen: "premium", wardrobes: "premium", tvUnit: "premium", falseCeiling: "premium" } }), 900000)]) {
      const bytes = await buildQuotePdf(quote);
      expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
      const doc = await PDFDocument.load(bytes);
      expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
      const { width, height } = doc.getPage(0).getSize();
      expect(Math.round(width)).toBe(595);
      expect(Math.round(height)).toBe(842);
      expect(bytes.length).toBeGreaterThan(8000);
    }
  });
});

describe("save_and_share tool without a database", () => {
  const turns = (...t: AssistantTurn[]): ChatClient => {
    let i = 0;
    return { complete: async () => t[Math.min(i++, t.length - 1)] };
  };
  it("degrades politely and the app keeps working", async () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const client = turns(
        { content: null, toolCalls: [{ id: "1", name: "save_and_share", arguments: "{}" }] },
        { content: "Sharing isn't switched on in this demo, but a human designer can send you the details.", toolCalls: [] },
      );
      const r = await runChat({ messages: [{ role: "user", content: "send this on whatsapp" }], quote: q, client });
      expect(r.cards[0]).toEqual({ type: "share", share: null });
      expect(r.blocked).toBeUndefined();
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });
});
