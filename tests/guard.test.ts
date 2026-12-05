import { describe, expect, it } from "vitest";
import {
  asksForDiscount, checkNumbers, collectNumbers, extractAmounts, promisesDiscount, userNumbers,
} from "@/lib/guard";

const allowed = (...n: number[]) => new Set(n);

describe("extractAmounts", () => {
  it("reads rupee formats", () => {
    expect(extractAmounts("Total ₹6,23,000 all-in").map((a) => a.value)).toEqual([623000]);
    expect(extractAmounts("Rs. 5,50,000 and INR 25000").map((a) => a.value)).toEqual([550000, 25000]);
    expect(extractAmounts("about 6.2 lakh").map((a) => a.value)).toEqual([620000]);
    expect(extractAmounts("₹5 lakh budget").map((a) => a.value)).toEqual([500000]);
    expect(extractAmounts("33k saved").map((a) => a.value)).toEqual([33000]);
    expect(extractAmounts("पाँच नहीं, ₹५,५०,००० और ५ लाख").map((a) => a.value)).toEqual([550000, 500000]);
  });
  it("ignores plain numbers that are not money", () => {
    expect(extractAmounts("2BHK, 850 sqft, 48 hours, 5% extra")).toEqual([]);
  });
  it("handles a trailing comma or full stop", () => {
    expect(extractAmounts("It is ₹5,000, which is fine. Or ₹7,000.").map((a) => a.value)).toEqual([5000, 7000]);
  });
});

describe("checkNumbers", () => {
  it("passes amounts that came from tools", () => {
    expect(checkNumbers("Your total is ₹6,23,000.", allowed(623000)).ok).toBe(true);
  });
  it("blocks an invented price", () => {
    const r = checkNumbers("The kitchen is ₹1,20,000 and the total is ₹6,23,000.", allowed(623000, 148500));
    expect(r.ok).toBe(false);
    expect(r.unsourced).toEqual(["₹1,20,000"]);
  });
  it("accepts the same figure rounded the way it is written", () => {
    expect(checkNumbers("about ₹6.2 lakh", allowed(623000)).ok).toBe(true);
    expect(checkNumbers("about 6.23 lakh", allowed(623000)).ok).toBe(true);
    expect(checkNumbers("about 6.5 lakh", allowed(623000)).ok).toBe(false);
  });
  it("does not accept a plain rupee amount that is only close", () => {
    expect(checkNumbers("₹6,23,001", allowed(623000)).ok).toBe(false);
  });
  it("accepts numbers the customer typed", () => {
    const a = new Set([...allowed(623000), ...userNumbers(["my budget is 5.5 lakh"])]);
    expect(checkNumbers("For your ₹5.5 lakh budget", a).ok).toBe(true);
    expect(checkNumbers("For your ₹5,50,000 budget", a).ok).toBe(true);
  });
  it("collects numbers from nested tool results, including negatives", () => {
    const s = collectNumbers({ total: 100, lines: [{ price: 5 }], alt: { differenceFromCurrent: -33000 } });
    expect(s.has(33000) && s.has(-33000) && s.has(100) && s.has(5)).toBe(true);
  });
});

describe("discount checks", () => {
  it("detects discount asks", () => {
    for (const m of [
      "Can you give me a discount?", "any cashback offers?", "please reduce the price",
      "can we negotiate", "give me best price", "lower the booking amount", "कुछ छूट मिलेगी?",
    ]) expect(asksForDiscount(m), m).toBe(true);
  });
  it("does not flag normal messages or explicit 'no discount' messages", () => {
    for (const m of [
      "My budget is 5 lakh, what fits?", "Why do quotes go up later?", "I don't want a discount, just fit my budget",
    ]) expect(asksForDiscount(m), m).toBe(false);
  });
  it("blocks replies that promise a discount", () => {
    for (const r of [
      "Sure, I can give you a 10% discount.", "We have a special offer for you.", "I'll waive the booking fee.", "Get 5% off today",
    ]) expect(promisesDiscount(r), r).toBe(true);
  });
  it("allows replies that refuse a discount", () => {
    expect(promisesDiscount("I can't offer a discount, but I can fit the scope to your budget.")).toBe(false);
    expect(promisesDiscount("There is no cashback. Want to talk to a designer?")).toBe(false);
  });
});
