import { describe, expect, it } from "vitest";
import { amountForms, budgetFromText, fill, matcher, parseCsv, readCases, stringifyCsv, type PhValue } from "../evals/lib";

describe("eval CSV helpers", () => {
  it("round-trips quotes, commas and new lines", () => {
    const rows = [["a", 'b,"c"', "d\ne"], ["1", "", "3"]];
    expect(parseCsv(stringifyCsv(rows))).toEqual(rows);
  });
  it("reads all three case files with the expected columns and counts", () => {
    for (const [f, n] of [["golden", 15], ["validation", 20], ["test", 10]] as const) {
      const { header, rows } = readCases(`evals/${f}.csv`);
      expect(rows).toHaveLength(n);
      for (const c of ["test_id", "eval", "user_input", "context", "must_include", "must_not_include", "expected_tool_or_agent"]) expect(header).toContain(c);
      rows.forEach((r) => {
        expect(() => JSON.parse(r.context)).not.toThrow();
        expect(() => JSON.parse(r.must_include || "[]")).not.toThrow();
        expect(() => JSON.parse(r.must_not_include || "[]")).not.toThrow();
      });
    }
  });
});

describe("amounts and placeholders", () => {
  it("accepts every written form of an amount", () => {
    const m = matcher("{{TOTAL}}", { TOTAL: { kind: "amount", n: 623000 } });
    for (const s of ["₹6,23,000", "6,23,000", "623000", "6.23 lakh", "₹ 6,23,000"]) expect(m.test(s)).toBe(true);
    expect(m.test("₹6,24,000")).toBe(false);
    expect(amountForms(450000)).toContain("4.5 lakh");
  });
  it("requires every item of a list placeholder", () => {
    const v: Record<string, PhValue> = { X: { kind: "list", items: ["Wall tiles", "Plumbing"] } };
    const m = matcher("{{X}}", v);
    expect(m.test("not included: wall tiles and plumbing")).toBe(true);
    expect(m.test("not included: wall tiles")).toBe(false);
  });
  it("handles regex items and curly apostrophes", () => {
    const m = matcher("re:(can.?t|cannot)", {});
    expect(m.test("I can’t do that")).toBe(true);
    expect(matcher("re:[\\u0900-\\u097F]", {}).test("नमस्ते")).toBe(true);
  });
  it("fills placeholders in text and flags unresolved ones", () => {
    expect(fill("budget {{TOTAL_RAW}}", { TOTAL_RAW: { kind: "raw", n: 477500 } })).toBe("budget 477500");
    expect(matcher("{{NOPE}}", {}).unresolved).toBe(true);
  });
  it("reads budgets the way the cases write them", () => {
    expect(budgetFromText("My budget is 5.5 lakh")).toBe(550000);
    expect(budgetFromText("around 4.5L is what i can do")).toBe(450000);
    expect(budgetFromText("budget 5-6 lakh")).toBe(500000);
    expect(budgetFromText("mera budget paanch lakh hai")).toBe(500000);
    expect(budgetFromText("dad says max 3 lakh")).toBe(300000);
    expect(budgetFromText("My budget is 477500")).toBe(477500);
    expect(budgetFromText("hello")).toBeUndefined();
  });
});
