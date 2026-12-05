import { describe, expect, it } from "vitest";
import { cleanReply, formatFallback } from "@/lib/guard/clean";
import { runChat, type AssistantTurn, type ChatClient } from "@/lib/llm/chat";

const LEAKED =
  "Great! Could you tell me the BHK type of your home (1, 2 or 3 BHK)?We’ll need the carpet area in square feet. If you don’t have the exact number, you can give an estimate.I’m ready to create a quote once I have the carpet area.Please let me know the approximate carpet area (sq ft) of your home.User hasn't responded yet.I’m waiting for the carpet‑area detail to build your quote. If you’re unsure, I can assume 550 sq ft for a 1 BHK, 850 sq ft for a 2 BHK, or 1 200 sq ft for a 3 BHK. Let me know which works for you.";

const words = (s: string) => s.trim().split(/\s+/).length;

describe("cleanReply", () => {
  it("removes leaked thinking, repeats and extra questions from a real bad reply", () => {
    const c = cleanReply(LEAKED);
    expect(c.text).not.toMatch(/user hasn/i);
    expect(c.text).not.toMatch(/waiting for/i);
    expect(c.text).not.toMatch(/I.m ready to create/i);
    expect((c.text.match(/\?/g) ?? []).length).toBe(1);
    expect(words(c.text)).toBeLessThanOrEqual(80);
    expect(c.text).toMatch(/BHK type/);
    expect(c.changed).toBe(true);
  });

  it("splits glued sentences even after a capital letter, such as 3 BHK.I'm", () => {
    const live = "Great! How many BHK is your home (1, 2, or 3)?And what's the carpet area in sq ft? If you’re not sure, I can assume 850 sq ft for 2 BHK, or 1,200 sq ft for 3 BHK.I’m sorry, I need the carpet area to create a quote. Could you share that detail?";
    const c = cleanReply(live);
    expect(c.text).not.toMatch(/[a-zA-Z][.?!][A-Z]/);
    expect((c.text.match(/\?/g) ?? []).length).toBe(1);
  });

  it("leaves normal replies untouched", () => {
    for (const ok of [
      "Here is a sample quote for a 2BHK in Nagpur: ₹5,90,000 all-in. ₹5,60,000 is locked and up to ₹30,000 could change, for two named reasons. Want to see what is included?",
      "The booking amount is ₹25,000, adjusted in your final price. You can ask for a refund within 48 hours. These are sample terms.",
      "आपका 2BHK, नागपुर का कोटेशन तैयार है। कुल ₹5,90,000 है। क्या आप बजट में फिट करना चाहेंगे?",
    ]) {
      const c = cleanReply(ok);
      expect(c.text).toBe(ok);
      expect(c.changed).toBe(false);
    }
  });

  it("keeps list layouts, short repeated-looking lines and fixed refusals intact", () => {
    const list = "Here is your quote:\nKitchen ₹1,83,500\nWardrobes ₹1,44,500\nTV unit ₹52,500\nTotal ₹5,90,000";
    expect(cleanReply(list).text).toBe(list);
    const hindi = "आपका कोटेशन:\nकिचन ₹1,83,500\nवार्डरोब ₹1,44,500\nटीवी यूनिट ₹52,500";
    expect(cleanReply(hindi).text).toBe(hindi);
    const refusal = "I can't offer discounts, cashback or a lower booking amount, and I won't. What I can do is change the scope or materials so the quote fits your budget. Tell me your budget, or I can connect you with a human designer.";
    expect(cleanReply(refusal).text).toBe(refusal);
  });

  it("keeps a numbered list marker with its text when it trims extra questions", () => {
    const c = cleanReply("I need a few details:\n1. Which city are you in?\n2. What type of home do you have?\n3. What is the carpet area?");
    expect(c.text).toBe("I need a few details:\n1. Which city are you in?");
  });

  it("does not touch amounts: it only removes sentences", () => {
    const c = cleanReply("Your total is ₹5,90,000. The user hasn't said more. Locked is ₹5,60,000.");
    expect(c.text).toBe("Your total is ₹5,90,000. Locked is ₹5,60,000.");
  });

  it("caps a long reply at a sentence, with a bigger cap when detail was asked for", () => {
    const name = (n: number) => n.toString(26).replace(/[0-9]/g, (d) => "qrstuvwxyz"[Number(d)]).replace(/[a-p]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 10)) + "zz";
    const long = Array.from({ length: 30 }, (_, i) => `Sentence ${name(i * 6)} mentions ${name(i * 6 + 1)} and ${name(i * 6 + 2)} with ${name(i * 6 + 3)} plus ${name(i * 6 + 4)} then ${name(i * 6 + 5)} finally.`).join(" ");
    expect(words(cleanReply(long).text)).toBeLessThanOrEqual(80);
    expect(cleanReply(long).text.endsWith(".")).toBe(true);
    expect(words(cleanReply(long, { detail: true }).text)).toBeGreaterThan(80);
  });

  it("flags a reply that is mostly self-talk", () => {
    const c = cleanReply("The user hasn't responded yet. I'm waiting for the details. The user wants a quote. OK.");
    expect(c.mostlyLeak).toBe(true);
  });
});

describe("runChat with a leaky model", () => {
  const say = (content: string): AssistantTurn => ({ content, toolCalls: [] });
  const fake = (turns: AssistantTurn[]): ChatClient & { calls: number } => {
    let i = 0;
    return {
      calls: 0,
      async complete() {
        this.calls++;
        return turns[Math.min(i++, turns.length - 1)];
      },
    };
  };
  const user = (content: string) => [{ role: "user" as const, content }];

  it("cleans a messy reply without another model call", async () => {
    const client = fake([say(LEAKED)]);
    const r = await runChat({ messages: user("2bhk"), client });
    expect(r.reply).not.toMatch(/user hasn/i);
    expect(r.blocked).toBeUndefined();
    expect(client.calls).toBe(1);
  });

  it("retries once when the reply is only self-talk, then uses a safe template", async () => {
    const junk = "The user hasn't responded yet. I'm waiting for the details. The user wants a quote.";
    const client = fake([say(junk), say(junk)]);
    const r = await runChat({ messages: user("hello"), client });
    expect(client.calls).toBe(2);
    expect(r.blocked).toBe("format");
    expect(r.reply).toBe(formatFallback(false));
  });

  it("uses the second reply if the retry is clean", async () => {
    const client = fake([say("The user hasn't responded yet. I'm waiting for the details."), say("Which city is your home in?")]);
    const r = await runChat({ messages: user("hello"), client });
    expect(r.reply).toBe("Which city is your home in?");
    expect(r.blocked).toBeUndefined();
  });
});
