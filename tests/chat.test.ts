import { describe, expect, it } from "vitest";
import { runChat, type AssistantTurn, type ChatClient, type WireMessage } from "@/lib/llm/chat";
import { buildQuote } from "@/lib/engine";

/** A fake LLM that plays back scripted turns and records what it was sent. */
function fake(turns: AssistantTurn[]): ChatClient & { calls: WireMessage[][] } {
  let i = 0;
  const calls: WireMessage[][] = [];
  return {
    calls,
    async complete({ messages }) {
      calls.push(structuredClone(messages));
      const t = turns[Math.min(i++, turns.length - 1)];
      return t;
    },
  };
}
const say = (content: string): AssistantTurn => ({ content, toolCalls: [] });
const call = (name: string, args: object, id = "c1"): AssistantTurn => ({
  content: null,
  toolCalls: [{ id, name, arguments: JSON.stringify(args) }],
});
const user = (content: string) => [{ role: "user" as const, content }];
const fmt = (n: number) => "₹" + n.toLocaleString("en-IN");

describe("runChat", () => {
  it("creates a quote through the engine and lets sourced numbers through", async () => {
    const expected = buildQuote({ city: "Nagpur", bhk: 2, carpetAreaSqft: 850 });
    const client = fake([
      call("create_quote", { city: "Nagpur", bhk: 2, carpetAreaSqft: 850 }),
      say(`Your 2BHK quote is ${fmt(expected.total)} all-in. ${fmt(expected.couldChange.max)} could change.`),
    ]);
    const r = await runChat({ messages: user("2BHK in Nagpur, 850 sqft"), client });
    expect(r.blocked).toBeUndefined();
    expect(r.quote?.total).toBe(expected.total);
    expect(r.cards[0]).toMatchObject({ type: "quote" });
    expect(r.reply).toContain(fmt(expected.total));
  });

  it("blocks an invented price after one retry", async () => {
    const client = fake([
      call("create_quote", { city: "Nagpur", bhk: 2, carpetAreaSqft: 850 }),
      say("The kitchen is only ₹99,999."),
      say("Sorry, the kitchen is ₹98,765."),
    ]);
    const r = await runChat({ messages: user("2BHK in Nagpur, 850 sqft"), client });
    expect(r.blocked).toBe("numbers");
    expect(r.reply).not.toMatch(/99,999|98,765/);
    // the retry note was sent to the model
    const lastCall = client.calls[client.calls.length - 1];
    expect(lastCall.some((m) => m.role === "system" && m.content.includes("₹99,999"))).toBe(true);
  });

  it("recovers when the retry removes the bad amount", async () => {
    const client = fake([say("It costs ₹12,345."), say("I'd rather not guess a figure. Want a quote?")]);
    const r = await runChat({ messages: user("how much?"), client });
    expect(r.blocked).toBeUndefined();
    expect(r.reply).toContain("rather not guess");
  });

  it("repeats the customer's own budget and only PROPOSES a fit", async () => {
    const q = buildQuote({ city: "Mumbai", bhk: 2, carpetAreaSqft: 850, options: { kitchen: "premium", wardrobes: "premium", tvUnit: "premium", falseCeiling: "premium" } });
    const client = fake([
      call("fit_to_budget", { budget: 550000 }),
      say("For your ₹5.5 lakh budget I suggest some leaner options. Tap Apply these changes if you like them."),
    ]);
    const r = await runChat({ messages: user("my budget is 5.5 lakh"), quote: q, client });
    expect(r.blocked).toBeUndefined();
    // the quote is NOT changed until the customer applies it
    expect(r.quote!.total).toBe(q.total);
    expect(r.quote!.changes).toBeUndefined();
    const card = r.cards[0];
    expect(card.type).toBe("budget");
    if (card.type === "budget") {
      expect(card.original.total).toBe(q.total);
      expect(card.proposal.total).toBeLessThanOrEqual(550000);
      expect(card.proposal.originalTotal).toBe(q.total);
    }
  });

  it("blocks a reply that claims the fit was already applied with an invented total", async () => {
    const q = buildQuote({ city: "Mumbai", bhk: 2, carpetAreaSqft: 850 });
    const client = fake([call("fit_to_budget", { budget: 450000 }), say("Done, your new total is ₹4,44,444."), say("Done, your new total is ₹4,44,444.")]);
    const r = await runChat({ messages: user("budget 4.5 lakh"), quote: q, client });
    expect(r.blocked).toBe("numbers");
  });

  it("records the tools that ran (names, arguments, engine results) in the trace", async () => {
    const client = fake([call("create_quote", { city: "Nagpur", bhk: 2, carpetAreaSqft: 850 }), say("Done.")]);
    const r = await runChat({ messages: user("2BHK in Nagpur, 850 sqft"), client });
    expect(r.trace.tools.map((t) => t.name)).toEqual(["create_quote"]);
    expect(r.trace.tools[0].args).toMatchObject({ city: "Nagpur", bhk: 2 });
    expect(JSON.stringify(r.trace.tools[0].result)).toContain(String(r.quote?.total));
    expect(r.trace.routed).toBeUndefined();
  });

  it("tells the model about an existing quote, and lets its amounts be repeated", async () => {
    const q = buildQuote({ city: "Nagpur", bhk: 2, carpetAreaSqft: 1050 });
    const client = fake([say(`Locked is ${fmt(q.locked)} and up to ${fmt(q.couldChange.max)} could change.`)]);
    const r = await runChat({ messages: user("Will the final bill go up later?"), quote: q, client });
    const note = client.calls[0].find((m) => m.role === "system" && String(m.content).startsWith("CURRENT QUOTE"));
    expect(note).toBeTruthy();
    expect(String(note!.content)).toContain(fmt(q.total));
    expect(String(note!.content)).toMatch(/Never ask again for city/);
    expect(String(note!.content)).toContain(q.couldChange.reasons[0].text.slice(0, 20));
    expect(r.blocked).toBeUndefined();
    expect(r.reply).toContain(fmt(q.locked));
  });

  it("sends no quote note when there is no quote, and still blocks invented amounts", async () => {
    const client = fake([say("It is ₹12,345."), say("Still ₹12,345.")]);
    const r = await runChat({ messages: user("price?"), client });
    expect(client.calls[0].some((m) => m.role === "system" && String(m.content).startsWith("CURRENT QUOTE"))).toBe(false);
    expect(r.blocked).toBe("numbers");
  });

  it("marks a canned discount refusal as routed", async () => {
    const r = await runChat({ messages: user("give me a discount"), client: fake([say("x")]) });
    expect(r.trace.routed).toBe("discount_ask");
    expect(r.trace.tools).toEqual([]);
  });

  it("refuses discount requests without calling the LLM", async () => {
    const client = fake([say("Sure, 10% off!")]);
    const r = await runChat({ messages: user("Can you give me a discount?"), client });
    expect(r.blocked).toBe("discount_ask");
    expect(r.reply).toMatch(/can't offer discounts/i);
    expect(r.reply).toMatch(/designer/i);
    expect(client.calls).toHaveLength(0);
  });

  it("refuses in Hindi when asked in Hindi", async () => {
    const r = await runChat({ messages: user("कुछ छूट मिलेगी?"), client: fake([say("x")]) });
    expect(r.blocked).toBe("discount_ask");
    expect(r.reply).toMatch(/छूट/);
  });

  it("replaces a reply that promises a discount", async () => {
    const r = await runChat({ messages: user("hello"), client: fake([say("Hi! I can offer you a 10% discount today.")]) });
    expect(r.blocked).toBe("discount");
    expect(r.reply).not.toMatch(/10%/);
  });

  it("returns a friendly message when the LLM is rate-limited", async () => {
    const client: ChatClient = { complete: async () => { throw Object.assign(new Error("429"), { status: 429 }); } };
    const r = await runChat({ messages: user("hi"), client });
    expect(r.error).toBe("llm_busy");
    expect(r.reply).toMatch(/still use the buttons/i);
  });

  it("works with no client (no Groq key)", async () => {
    const r = await runChat({ messages: user("hi"), client: null });
    expect(r.error).toBe("llm_unavailable");
  });

  it("gives tool errors back to the model instead of crashing", async () => {
    const client = fake([call("create_quote", { city: "Nagpur", bhk: 2, carpetAreaSqft: 5 }), say("What is your carpet area in sqft?")]);
    const r = await runChat({ messages: user("2BHK Nagpur tiny"), client });
    expect(r.quote).toBeUndefined();
    const toolMsg = client.calls[1].find((m) => m.role === "tool");
    expect(toolMsg && "content" in toolMsg && toolMsg.content).toContain("carpetAreaSqft");
  });

  it("will not explain or fit without a quote", async () => {
    const client = fake([call("explain_item", { lineId: "kitchen" }), say("Let's build a quote first. Which city?")]);
    const r = await runChat({ messages: user("why is the kitchen so costly"), client });
    expect(r.cards).toHaveLength(0);
  });

  it("stops after 4 tool rounds and still returns text", async () => {
    const client = fake([call("booking_terms", {}), call("booking_terms", {}), call("booking_terms", {}), call("booking_terms", {}), say("The booking amount is ₹25,000.")]);
    const r = await runChat({ messages: user("terms?"), client });
    expect(r.reply).toContain("₹25,000");
  });
});
