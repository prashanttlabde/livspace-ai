"use client";

import { useRef, useState, type Ref } from "react";
import { track } from "@/lib/track";
import type { Quote } from "@/lib/engine";
import AskBar from "./AskBar";
import Chips, { type Chip } from "./Chips";
import ItemSheet from "./ItemSheet";
import MessageList from "./MessageList";
import { useT } from "./useT";
import type { QuickReply, UIMessage } from "./types";

interface Props {
  messages: UIMessage[];
  input: string;
  onInput: (v: string) => void;
  onSend: () => void;
  busy: boolean;
  onQuick: (q: QuickReply) => void;
  stageChips: Chip[];
  onNewChat: () => void;
  onAskBudget: () => void;
  quote: Quote | undefined;
  onApplyFit: (proposal: Quote) => void;
  onReset: () => void;
  onBudgetSet: (budget: number) => void;
  cardRef: Ref<HTMLElement>;
  inputRef: Ref<HTMLTextAreaElement>;
  /** Set when the on-screen keyboard shrinks the visible area (mobile). */
  heightPx: number | null;
}

export default function ChatCanvas({
  messages, input, onInput, onSend, busy, onQuick, stageChips, onNewChat, onAskBudget, quote, onApplyFit, onReset, onBudgetSet, cardRef, inputRef, heightPx,
}: Props) {
  const { t } = useT();
  const [sheet, setSheet] = useState<{ quote: Quote; lineId: string } | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const closeSheet = () => {
    setSheet(null);
    openerRef.current?.focus({ preventScroll: true });
  };
  // The buttons inside a reply already offer the next steps; don't show them twice.
  const last = messages[messages.length - 1];
  const showStage = stageChips.length > 0 && !(last?.quick && last.quick.length > 0);
  return (
    <section
      ref={cardRef}
      role="region"
      aria-label={t.chatRegion}
      style={heightPx ? { height: heightPx } : undefined}
      className="relative mx-auto flex h-[70dvh] max-h-[720px] min-h-[420px] w-full max-w-[760px] scroll-mt-4 flex-col overflow-hidden rounded-[28px] border border-line bg-bg text-ink shadow-[0_12px_40px_rgba(43,38,34,0.16)] md:h-[640px]"
    >
      <header className="flex items-center justify-between gap-3 bg-ink px-5 py-3 text-bg">
        <div className="flex items-center gap-3">
          <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-bg font-serif text-sm font-semibold text-ink">
            CQ
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-ink bg-ok" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-wide">{t.chatTitle}</p>
            <p className="text-xs text-bg/70">{t.chatStatus}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="whitespace-nowrap rounded-md border border-bg/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider hover:bg-bg/10 md:hidden"
        >
          {t.newChat}
        </button>
      </header>

      <MessageList
        messages={messages}
        onQuick={onQuick}
        quickDisabled={busy}
        onOpenLine={(quote, lineId, opener) => {
          openerRef.current = opener;
          setSheet({ quote, lineId });
          track("item_explained", { lineId, source: "card" });
        }}
        onAskBudget={onAskBudget}
        quote={quote}
        onApplyFit={onApplyFit}
        onReset={onReset}
        onBudgetSet={onBudgetSet}
      />

      {showStage && (
        <div className="px-4 pb-3">
          <Chips chips={stageChips} disabled={busy} align="start" scroll />
        </div>
      )}
      <AskBar id="ask-dock" variant="dock" value={input} onChange={onInput} onSend={onSend} disabled={busy} inputRef={inputRef} />
      <p className="bg-bg px-4 pb-2 text-center text-[11px] text-muted">{t.barNote}</p>
      {sheet && <ItemSheet quote={sheet.quote} lineId={sheet.lineId} onClose={closeSheet} />}
    </section>
  );
}
