"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { fitToBudget, originalOf, type ItemExplanation, type Quote } from "@/lib/engine";
import { postJson, streamChat } from "@/lib/chatClient";
import { inr } from "@/lib/format";
import { cityLabel, type Dict, type Lang } from "@/lib/i18n";
import { sessionId, track } from "@/lib/track";
import { useT } from "./useT";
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
const OTHER = "Other city";
const cityQuick = (t: Dict, lang: Lang): QuickReply[] =>
  CITIES.map((c) => ({ label: c === OTHER ? t.otherCity : cityLabel(c, lang), action: { type: "city", city: c } }));
const bhkQuick = (city: string): QuickReply[] =>
  ([1, 2, 3] as const).map((b) => ({ label: `${b}BHK`, action: { type: "bhk", city, bhk: b } }));
const followQuick = (t: Dict): QuickReply[] => [
  { label: t.whyKitchen, action: { type: "explain", lineId: "kitchen" } },
  ...[400000, 500000, 600000].map((b): QuickReply => ({ label: t.fitTo(inr(b)), action: { type: "fit", budget: b } })),
];
const fallbackQuick = (t: Dict, quote?: Quote): QuickReply[] =>
  quote ? followQuick(t) : [{ label: t.getSampleQuote, action: { type: "startFlow" } }];

export default function HomeShell({ children }: { children: ReactNode }) {
  const { t, lang } = useT();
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
  const chatOpenedRef = useRef(false);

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
    if (!chatOpenedRef.current) {
      chatOpenedRef.current = true;
      track("chat_opened", { lang });
    }
    setMessages((prev) => [...prev, u, { id: botId, role: "assistant", text: "", cards: [], streaming: true }]);
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let nextQuote = quote;
    let failed = false;
    await streamChat({ messages: history.slice(-8), quote, lang, sessionId: sessionId() }, ctrl.signal, (ev) => {
      if (ev.type === "card") patch(botId, (m) => ({ ...m, cards: [...m.cards, ev.card] }));
      else if (ev.type === "token") patch(botId, (m) => ({ ...m, text: m.text + ev.text }));
      else {
        nextQuote = ev.quote ?? nextQuote;
        failed = ev.error !== undefined;
      }
    });
    if (ctrl.signal.aborted) return;
    setQuote(nextQuote);
    patch(botId, (m) => ({ ...m, streaming: false, quick: failed ? fallbackQuick(t, nextQuote) : undefined }));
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
      add(botMsg(t.askCity, { quick: cityQuick(t, lang) }));
    } else if (a.type === "city") {
      add(botMsg(t.askBhk, { quick: bhkQuick(a.city) }));
    } else if (a.type === "bhk") {
      setBusy(true);
      const res = await postJson<{ quote: Quote }>("/api/quote", { city: a.city, bhk: a.bhk });
      setBusy(false);
      if (!res) return add(botMsg(t.sorryQuote, { quick: [{ label: t.startAgain, action: { type: "startFlow" } }] }));
      setQuote(res.quote);
      track("quote_created", { total: res.quote.total, bhk: a.bhk, source: "chip" });
      add(botMsg(t.quoteReady(a.bhk), { cards: [{ type: "quote", quote: res.quote }], quick: followQuick(t) }));
    } else if (a.type === "explain") {
      setBusy(true);
      const res = await postJson<{ item: ItemExplanation }>("/api/explain", { quote, lineId: a.lineId });
      setBusy(false);
      if (res) track("item_explained", { lineId: a.lineId, source: "chip" });
      add(res ? botMsg(t.explainReady, { cards: [{ type: "item", item: res.item }], quick: followQuick(t) }) : botMsg(t.sorryLoad, { quick: followQuick(t) }));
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
      ...(withUserMsg ? [userMsg(t.fitToMyBudget)] : []),
      botMsg(t.budgetPanelIntro, { cards: [{ type: "budget", original, proposal }] }),
    ]);
    noteUnread();
  }

  function applyFit(proposal: Quote) {
    setQuote(proposal);
    track("budget_fit_applied", { budget: proposal.fit?.budget ?? 0, fittedTotal: proposal.total, originalTotal: proposal.originalTotal ?? proposal.total, within: (proposal.fit?.overBy ?? 0) === 0 });
    setMessages((prev) => [
      ...prev,
      botMsg(t.appliedMsg, {
        cards: [{ type: "quote", quote: proposal }],
        quick: followQuick(t),
      }),
    ]);
    noteUnread();
  }

  function resetFit() {
    if (!quote) return;
    const original = originalOf(quote);
    setQuote(original);
    setMessages((prev) => [...prev, botMsg(t.resetMsg, { cards: [{ type: "quote", quote: original }], quick: followQuick(t) })]);
    noteUnread();
  }

  function designer() {
    track("designer_handoff_clicked", { total: quote?.total ?? 0 });
    setMessages((prev) => [...prev, userMsg(t.talkToDesigner), botMsg(t.designerNote)]);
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

  const starters: Chip[] = t.starters.map((s) => ({
    label: s.label,
    onClick: () => {
      track("entry_chip_clicked", { chip: s.id });
      if (s.id === "designer") designer();
      else send(s.label);
    },
  }));
  const stageChips: Chip[] = quote
    ? [
        { label: t.fitToMyBudget, onClick: () => openBudgetPanel() },
        { label: t.whyKitchen, onClick: () => send(t.whyKitchen) },
        { label: t.bookingTerms, onClick: () => send(t.bookingTermsMsg) },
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
          onBudgetSet={(budget) => track("budget_set", { budget })}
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
