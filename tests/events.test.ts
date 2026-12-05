import { describe, expect, it } from "vitest";
import { sanitizeMeta } from "../lib/events";
import { computeMetrics } from "../lib/metrics";
import { getDict, localizeLine, parseLang } from "../lib/i18n";
import { buildQuote } from "../lib/engine";

describe("sanitizeMeta", () => {
  it("drops names, phones, free text and unknown keys", () => {
    const m = sanitizeMeta({ total: 623000.4, name: "Asha", phone: "9999999999", chip: "quote", lineId: "hello world please", within: true, nested: { a: 1 } });
    expect(m).toEqual({ total: 623000, chip: "quote", within: true });
  });
  it("ignores non-objects", () => {
    expect(sanitizeMeta("x")).toEqual({});
    expect(sanitizeMeta(null)).toEqual({});
    expect(sanitizeMeta([1])).toEqual({});
  });
});

describe("computeMetrics", () => {
  const row = (session_id: string, type: string, meta: Record<string, unknown> = {}) => ({ session_id, type, meta });
  it("computes rates from sessions", () => {
    const m = computeMetrics([
      row("a", "chat_opened"), row("a", "quote_created"), row("a", "budget_set"), row("a", "budget_fit_applied", { within: true }), row("a", "whatsapp_shared"),
      row("b", "chat_opened"),
      row("c", "chat_opened"), row("c", "quote_created"), row("c", "budget_fit_applied", { within: false }),
      row("a", "guard_blocked"),
    ]);
    expect(m.chatsOpened).toBe(3);
    expect(m.chatToQuoteRate).toBeCloseTo(2 / 3);
    expect(m.budgetRate).toBeCloseTo(1 / 2);
    expect(m.withinBudgetRate).toBeCloseTo(1 / 2);
    expect(m.sharesPerQuote).toBeCloseTo(1 / 2);
    expect(m.guardBlocks).toBe(1);
  });
  it("ignores eval sessions completely", () => {
    const m = computeMetrics([row("eval-abc12345", "chat_opened"), row("eval-abc12345", "quote_created"), row("real-session-1", "chat_opened")]);
    expect(m.totalEvents).toBe(1);
    expect(m.chatsOpened).toBe(1);
    expect(m.quotes).toBe(0);
    expect(m.sessions).toBe(1);
  });
  it("returns null rates with no data", () => {
    const m = computeMetrics([]);
    expect(m.chatToQuoteRate).toBeNull();
    expect(m.sharesPerQuote).toBeNull();
  });
});

describe("i18n", () => {
  it("parses language codes safely", () => {
    expect(parseLang("hi")).toBe("hi");
    expect(parseLang("fr")).toBe("en");
    expect(parseLang(undefined)).toBe("en");
  });
  it("Hindi has every key English has", () => {
    const en = getDict("en");
    const hi = getDict("hi");
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
  });
  it("localizing a line never changes the price", () => {
    const q = buildQuote({ city: "Nagpur", bhk: 2, carpetAreaSqft: 900, scope: { kitchen: true, wardrobes: true, tvUnit: true, falseCeiling: true }, style: "modern" } as never);
    const before = q.lines.map((l) => l.price);
    q.lines.forEach((l) => localizeLine(l, "hi"));
    expect(q.lines.map((l) => l.price)).toEqual(before);
  });
});
