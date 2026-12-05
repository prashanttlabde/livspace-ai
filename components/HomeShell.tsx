"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { fitToBudget, originalOf, type ItemExplanation, type Quote } from "@/lib/engine";
import { postJson, streamChat } from "@/lib/chatClient";
import { inr } from "@/lib/format";
import ChatCanvas from "./ChatCanvas";
import type { Chip } from "./Chips";
import Header from "./Header";
import HeroCard from "./HeroCard";
import Launcher from "./Launcher";
import SampleBanner from "./SampleBanner";
import type { QuickReply, UIMessage } from "./types";

let counter = 0;
const nid = () => `m${++counter}`;

// Quick replies: these call the engine directly, so they work even if the LLM is down.
const CITIES = ["Mumbai", "Bengaluru", "Pune", "Nagpur", "Indore", "Other city"];
const cityQuick = (): QuickReply[] => CITIES.map((c) => ({ label: c, action: { type: "city", city: c } }));
const bhkQuick = (city: string): QuickReply[] =>
  ([1, 2, 3] as const).map((b) => ({ label: `${b}BHK`, action: { type: "bhk", city, bhk: b } }));
const followQuick = (): QuickReply[] => [
  { label: "Why is the kitchen this price?", action: { type: "explain", lineId: "kitchen" } },
  ...[400000, 500000, 600000].map((b): QuickReply => ({ label: `Fit to ${inr(b)}`, action: { type: "fit", budget: b } })),
];
const fallbackQuick = (quote?: Quote): QuickReply[] =>
  quote ? followQuick() : [{ label: "Get a sample quote", action: { type: "startFlow" } }];

const DESIGNER_NOTE =
  "This is a demo, so no designer is connected and no details are collected. In a real version, this would hand your quote to a human designer.";

export default function HomeShell({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState<Quote>();
  const [visible, setVisible] = useState(true);
  const [unread, setUnread] = useState(false);
  const [vvh, setVvh] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const heroInputRef = useRef<HTMLTextAreaElement>(null);
  const dockInputRef = useRef<HTMLTextAreaElement>(null);
  const wasStarted = useRef(false);
  const visibleRef = useRef(true);

  const started = messages.length > 0;

  // Move focus to the right input when the chat opens or is reset.
  useEffect(() => {
    if (started && !wasStarted.current) dockInputRef.current?.focus();
    if (!started && wasStarted.current) heroInputRef.current?.focus();
    wasStarted.current = started;
  }, [started]);

  // Know when the chat has scrolled out of view, for the floating launcher.
  useEffect(() => {
    const el = cardRef.current;
    if (!started || !el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        setVisible(entry.isIntersecting);
        if (entry.isIntersecting) setUnread(false);
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [started]);

  // When the phone keyboard opens, only the chat card shrinks.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !started) return;
    const onResize = () => setVvh(vv.height < window.innerHeight * 0.8 ? Math.round(vv.height - 16) : null);
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, [started]);

  const patch = (id: string, fn: (m: UIMessage) => UIMessage) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m)));

  const userMsg = (text: string): UIMessage => ({ id: nid(), role: "user", text, cards: [] });
  const botMsg = (text: string, extra: Partial<UIMessage> = {}): UIMessage => ({ id: nid(), role: "assistant", text, cards: [], ...extra });

  const noteUnread = () => {
    if (!visibleRef.current) setUnread(true);
  };

  // ----- LLM chat -----
  async function send(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    setInput("");
    const u = userMsg(text);
    const botId = nid();
    const history = [...messages, u].filter((m) => m.text).map((m) => ({ role: m.role, content: m.text }));
    setMessages((prev) => [...prev, u, { id: botId, role: "assistant", text: "", cards: [], streaming: true }]);
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let nextQuote = quote;
    let failed = false;
    await streamChat({ messages: history.slice(-8), quote }, ctrl.signal, (ev) => {
      if (ev.type === "card") patch(botId, (m) => ({ ...m, cards: [...m.cards, ev.card] }));
      else if (ev.type === "token") patch(botId, (m) => ({ ...m, text: m.text + ev.text }));
      else {
        nextQuote = ev.quote ?? nextQuote;
        failed = ev.error !== undefined;
      }
    });
    if (ctrl.signal.aborted) return;
    setQuote(nextQuote);
    patch(botId, (m) => ({ ...m, streaming: false, quick: failed ? fallbackQuick(nextQuote) : undefined }));
    setBusy(false);
    noteUnread();
  }

  // ----- Quick replies (no LLM) -----
  async function runQuick(q: QuickReply) {
    if (busy) return;
    const a = q.action;
    if (a.type === "designer") return designer();
    setMessages((prev) => [...prev, userMsg(q.label)]);
    const add = (m: UIMessage) => setMessages((prev) => [...prev, m]);

    if (a.type === "startFlow") {
      add(botMsg("Which city is your home in?", { quick: cityQuick() }));
    } else if (a.type === "city") {
      add(botMsg("Which home type?", { quick: bhkQuick(a.city) }));
    } else if (a.type === "bhk") {
      setBusy(true);
      const res = await postJson<{ quote: Quote }>("/api/quote", { city: a.city, bhk: a.bhk });
      setBusy(false);
      if (!res) return add(botMsg("Sorry, I couldn't build that quote. Please try again.", { quick: [{ label: "Start again", action: { type: "startFlow" } }] }));
      setQuote(res.quote);
      add(botMsg(`Here is a sample quote. I assumed a typical size for a ${a.bhk}BHK. You can tell me your exact area in the chat.`, { cards: [{ type: "quote", quote: res.quote }], quick: followQuick() }));
    } else if (a.type === "explain") {
      setBusy(true);
      const res = await postJson<{ item: ItemExplanation }>("/api/explain", { quote, lineId: a.lineId });
      setBusy(false);
      add(res ? botMsg("Here is what that line includes.", { cards: [{ type: "item", item: res.item }], quick: followQuick() }) : botMsg("Sorry, I couldn't load that. Please try again.", { quick: followQuick() }));
    } else if (a.type === "fit") {
      openBudgetPanel(a.budget, false);
    }
    noteUnread();
  }

  // ----- Budget panel (no LLM): the panel fits from the ORIGINAL quote and only applies on tap -----
  function openBudgetPanel(budget?: number, withUserMsg = true) {
    if (busy || !quote) return;
    const original = originalOf(quote);
    const start = budget ?? Math.max(50000, Math.round((original.total * 0.9) / 10000) * 10000);
    const proposal = fitToBudget(original, start);
    setMessages((prev) => [
      ...prev,
      ...(withUserMsg ? [userMsg("Fit to my budget")] : []),
      botMsg("Set your budget and I will suggest changes. Nothing changes until you apply them.", { cards: [{ type: "budget", original, proposal }] }),
    ]);
    noteUnread();
  }

  function applyFit(proposal: Quote) {
    setQuote(proposal);
    setMessages((prev) => [
      ...prev,
      botMsg("Applied. Your original total stays visible for comparison, and you can go back any time.", {
        cards: [{ type: "quote", quote: proposal }],
        quick: followQuick(),
      }),
    ]);
    noteUnread();
  }

  function resetFit() {
    if (!quote) return;
    const original = originalOf(quote);
    setQuote(original);
    setMessages((prev) => [...prev, botMsg("Back to your original quote.", { cards: [{ type: "quote", quote: original }], quick: followQuick() })]);
    noteUnread();
  }

  function designer() {
    setMessages((prev) => [...prev, userMsg("Talk to a designer"), botMsg(DESIGNER_NOTE)]);
  }

  function newChat() {
    abortRef.current?.abort();
    setMessages([]);
    setQuote(undefined);
    setInput("");
    setBusy(false);
    setUnread(false);
    setVvh(null);
    visibleRef.current = true;
    setVisible(true);
  }

  function backToChat() {
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    dockInputRef.current?.focus({ preventScroll: true });
  }

  const starters: Chip[] = [
    { label: "Get a quote for my 2BHK", onClick: () => send("Get a quote for my 2BHK") },
    { label: "My budget is ₹5 lakh, what fits?", onClick: () => send("My budget is ₹5 lakh, what fits?") },
    { label: "Why do quotes go up later?", onClick: () => send("Why do quotes go up later?") },
    { label: "Talk to a designer", onClick: designer },
  ];
  const stageChips: Chip[] = quote
    ? [
        { label: "Fit to my budget", onClick: () => openBudgetPanel() },
        { label: "Why is the kitchen this price?", onClick: () => send("Why is the kitchen this price?") },
        { label: "Booking terms", onClick: () => send("What are the booking terms?") },
      ]
    : [];

  return (
    <div className="flex min-h-screen flex-col">
      <Header started={started} onNewChat={newChat} onDesigner={designer} />
      <HeroCard
        started={started}
        input={input}
        onInput={setInput}
        onSend={() => send(input)}
        busy={busy}
        starters={starters}
        inputRef={heroInputRef}
      >
        <ChatCanvas
          messages={messages}
          input={input}
          onInput={setInput}
          onSend={() => send(input)}
          busy={busy}
          onQuick={runQuick}
          stageChips={stageChips}
          onNewChat={newChat}
          onAskBudget={() => openBudgetPanel()}
          quote={quote}
          onApplyFit={applyFit}
          onReset={resetFit}
          cardRef={cardRef}
          inputRef={dockInputRef}
          heightPx={vvh}
        />
      </HeroCard>
      {children}
      <SampleBanner />
      <Launcher show={started && !visible} unread={unread} onClick={backToChat} />
    </div>
  );
}
