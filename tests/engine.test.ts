import { describe, expect, it } from "vitest";
import { bookingTerms, buildQuote, explainItem, fitToBudget, originalOf, refit, cityTier, GROUPS, type QuoteInputs } from "@/lib/engine";

const home: QuoteInputs = { city: "Mumbai", bhk: 2, carpetAreaSqft: 850 };
const premium: QuoteInputs = {
  ...home,
  options: { kitchen: "premium", wardrobes: "premium", tvUnit: "premium", falseCeiling: "premium" },
};
const lean: QuoteInputs = {
  ...home,
  options: { kitchen: "lean", wardrobes: "lean", tvUnit: "lean", falseCeiling: "lean" },
};

describe("buildQuote", () => {
  it("total equals the sum of the lines", () => {
    for (const i of [home, premium, lean, { ...home, bhk: 3 as const, carpetAreaSqft: 1300, city: "Nagpur" }]) {
      const q = buildQuote(i);
      expect(q.total).toBe(q.lines.reduce((s, l) => s + l.price, 0));
    }
  });

  it("locked + could-change ceiling equals total, and reasons add up", () => {
    const q = buildQuote(home);
    expect(q.locked + q.couldChange.max).toBe(q.total);
    expect(q.couldChange.reasons.reduce((s, r) => s + r.max, 0)).toBe(q.couldChange.max);
    expect(q.couldChange.max % 1000).toBe(0);
    expect(q.couldChange.max).toBe(Math.round((q.total * 0.05) / 1000) * 1000);
  });

  it("only the civil line is 'partly'; all else is locked", () => {
    const q = buildQuote(home);
    expect(q.lines.filter((l) => l.status === "partly").map((l) => l.id)).toEqual(["civil"]);
  });

  it("premium > standard > lean, and sample range looks right for 2BHK metro", () => {
    const [p, s, l] = [premium, home, lean].map((i) => buildQuote(i).total);
    expect(p).toBeGreaterThan(s);
    expect(s).toBeGreaterThan(l);
    expect(p).toBeGreaterThan(650000);
    expect(p).toBeLessThan(710000);
    expect(l).toBeGreaterThan(400000);
    expect(l).toBeLessThan(440000);
  });

  it("city multiplier lowers prices for tier-2 and tier-3", () => {
    const metro = buildQuote(home).total;
    const t2 = buildQuote({ ...home, city: "Nagpur" }).total;
    const t3 = buildQuote({ ...home, city: "Somewhere Small" }).total;
    expect(cityTier("Nagpur")).toBe("tier2");
    expect(cityTier("Somewhere Small")).toBe("tier3");
    expect(t2).toBeLessThan(metro);
    expect(t3).toBeLessThan(t2);
    expect(Math.abs(t2 / metro - 0.9)).toBeLessThan(0.01);
  });

  it("leaving an item out of scope removes its line", () => {
    const q = buildQuote({ ...home, scope: { tvUnit: false } });
    expect(q.lines.find((l) => l.id === "tvUnit")).toBeUndefined();
    expect(q.total).toBeLessThan(buildQuote(home).total);
  });

  it("rejects bad input", () => {
    expect(() => buildQuote({ ...home, carpetAreaSqft: 10 })).toThrow();
    expect(() => buildQuote({ ...home, bhk: 4 as never })).toThrow();
    expect(() => buildQuote({ ...home, scope: { kitchen: false, wardrobes: false, tvUnit: false, falseCeiling: false } })).toThrow();
  });
});

describe("fitToBudget", () => {
  it("brings the total within budget when possible and never exceeds the original", () => {
    const q = buildQuote(premium);
    const f = fitToBudget(q, 500000);
    expect(f.total).toBeLessThanOrEqual(500000);
    expect(f.total).toBeLessThanOrEqual(q.total);
    expect(f.originalTotal).toBe(q.total);
    expect(f.fit?.overBy).toBe(0);
    expect(f.fit?.spareBy).toBe(500000 - f.total);
    expect(f.changes!.length).toBeGreaterThan(0);
    expect(f.changes!.reduce((s, c) => s + c.saves, 0)).toBe(q.total - f.total);
  });

  it("never changes fixed items", () => {
    const q = buildQuote(premium);
    const f = fitToBudget(q, 450000);
    for (const id of ["civil", "installation"]) {
      expect(f.lines.find((l) => l.id === id)!.price).toBe(q.lines.find((l) => l.id === id)!.price);
    }
  });

  it("does nothing, and never discounts, when already within budget", () => {
    const q = buildQuote(home);
    const f = fitToBudget(q, q.total + 50000);
    expect(f.total).toBe(q.total);
    expect(f.changes).toBeUndefined();
    expect(f.fit?.spareBy).toBe(50000);
  });

  it("picks the smallest single step that closes a small gap", () => {
    const q = buildQuote(premium);
    const f = fitToBudget(q, q.total - 5000);
    expect(f.changes).toHaveLength(1);
    expect(f.total).toBeLessThanOrEqual(q.total - 5000);
  });

  it("leanest version still over budget: returns it with the honest gap", () => {
    const q = buildQuote(premium);
    const f = fitToBudget(q, 100000);
    const leanTotal = buildQuote(lean).total;
    expect(f.total).toBe(leanTotal);
    expect(f.fit?.overBy).toBe(leanTotal - 100000);
    expect(f.fit?.spareBy).toBe(0);
    for (const g of GROUPS) expect(f.inputs.options[g]).toBe("lean");
  });

  it("keeps the first original total when fitted twice", () => {
    const q = buildQuote(premium);
    const f1 = fitToBudget(q, 550000);
    const f2 = fitToBudget(f1, 480000);
    expect(f2.originalTotal).toBe(q.total);
    expect(f2.total).toBeLessThanOrEqual(f1.total);
    expect(f2.changes!.reduce((s, c) => s + c.saves, 0)).toBe(q.total - f2.total);
  });

  it("rejects a bad budget", () => {
    expect(() => fitToBudget(buildQuote(home), -5)).toThrow();
    expect(() => fitToBudget(buildQuote(home), NaN)).toThrow();
  });
});

describe("explainItem and bookingTerms", () => {
  it("explains a line with alternatives priced by the engine", () => {
    const q = buildQuote(home);
    const e = explainItem(q, "kitchen")!;
    expect(e.price).toBe(q.lines.find((l) => l.id === "kitchen")!.price);
    expect(e.alternatives).toHaveLength(2);
    expect(e.includes.length).toBeGreaterThan(0);
    expect(e.excludes.length).toBeGreaterThan(0);
    expect(explainItem(q, "civil")!.alternatives).toEqual([]);
    expect(explainItem(q, "nope")).toBeNull();
  });

  it("booking terms are the sample terms", () => {
    const b = bookingTerms();
    expect(b.amount).toBe(25000);
    expect(b.refundWindowHours).toBe(48);
    expect(b.sample).toBe(true);
  });
});

describe("rehydrateQuote", () => {
  it("rebuilds a tampered quote from its inputs", async () => {
    const { rehydrateQuote } = await import("@/lib/engine");
    const q = fitToBudget(buildQuote(premium), 520000);
    const tampered = JSON.parse(JSON.stringify(q));
    tampered.total = 1;
    tampered.lines[0].price = 1;
    tampered.originalTotal = 999999;
    const r = rehydrateQuote(tampered)!;
    expect(r.total).toBe(q.total);
    expect(r.originalTotal).toBe(q.originalTotal);
    expect(r.changes).toEqual(q.changes);
    expect(r.fit).toEqual(q.fit);
  });

  it("returns undefined for junk", async () => {
    const { rehydrateQuote } = await import("@/lib/engine");
    expect(rehydrateQuote(null)).toBeUndefined();
    expect(rehydrateQuote({ inputs: { bhk: 9 } })).toBeUndefined();
    expect(rehydrateQuote("hello")).toBeUndefined();
  });
});

describe("originalOf and refit", () => {
  it("originalOf restores the exact pre-fit quote", () => {
    const q = buildQuote(premium);
    const f = fitToBudget(q, 480000);
    const o = originalOf(f);
    expect(o.total).toBe(q.total);
    expect(o.inputs.options).toEqual(q.inputs.options);
    expect(o.changes).toBeUndefined();
    expect(o.fit).toBeUndefined();
    expect(originalOf(q).total).toBe(q.total);
  });

  it("a higher budget restores items instead of staying stuck at the lower fit", () => {
    const q = buildQuote(premium);
    const low = refit(q, 450000);
    const high = refit(low, 560000);
    expect(high.total).toBeGreaterThan(low.total);
    expect(high.total).toBeLessThanOrEqual(560000);
    expect(high.originalTotal).toBe(q.total);
    expect(high.changes!.reduce((s, c) => s + c.saves, 0)).toBe(q.total - high.total);
  });

  it("refit above the original total changes nothing and never upgrades", () => {
    const q = buildQuote(home);
    const f = refit(fitToBudget(q, q.total - 40000), q.total + 100000);
    expect(f.total).toBe(q.total);
    expect(f.changes).toBeUndefined();
  });
});
