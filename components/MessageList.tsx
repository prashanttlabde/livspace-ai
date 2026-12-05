"use client";

import { useEffect, useRef } from "react";
import type { Quote } from "@/lib/engine";
import Avatar from "./Avatar";
import CardPreview from "./CardPreview";
import type { QuickReply, UIMessage } from "./types";
import { useT } from "./useT";

export default function MessageList({
  messages,
  onQuick,
  quickDisabled,
  onOpenLine,
  onAskBudget,
  quote,
  onApplyFit,
  onReset,
  onBudgetSet,
}: {
  messages: UIMessage[];
  onQuick: (q: QuickReply) => void;
  quickDisabled: boolean;
  onOpenLine: (quote: Quote, lineId: string, opener: HTMLElement) => void;
  onAskBudget: () => void;
  quote: Quote | undefined;
  onApplyFit: (proposal: Quote) => void;
  onReset: () => void;
  onBudgetSet: (budget: number) => void;
}) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const lastRef = useRef<HTMLDivElement>(null);
  const last = messages[messages.length - 1];

  // Scroll only the chat area (never the page) to the newest content.
  // A reply with a card scrolls to the top of that card, so the total is the first thing seen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const card = lastRef.current;
    el.scrollTop = last?.role === "assistant" && last.cards.length > 0 && card ? card.offsetTop - 12 : el.scrollHeight;
  }, [messages, last]);

  return (
    <div ref={ref} aria-live="polite" className="relative flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
      {messages.map((m) =>
        m.role === "user" ? (
          <div key={m.id} className="flex justify-end">
            <p className="max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-ink px-4 py-2.5 text-[15px] leading-6 text-bg">{m.text}</p>
          </div>
        ) : (
          <div key={m.id} ref={m === last ? lastRef : undefined} className="flex items-start gap-3">
            <Avatar />
            <div className="min-w-0 flex-1 pt-0.5 text-[15px] leading-6">
              {m.cards.map((c, i) => (
                <CardPreview key={i} card={c} interactive={m === last && !quickDisabled} onOpenLine={onOpenLine} onAskBudget={onAskBudget} quote={quote} onApplyFit={onApplyFit} onReset={onReset} onBudgetSet={onBudgetSet} />
              ))}
              {m.text && <p className={`whitespace-pre-wrap ${m.cards.length ? "mt-3" : ""}`}>{m.text}</p>}
              {m.streaming && !m.text && (
                <span role="status" aria-label={t.thinking} className="mt-1 inline-flex gap-1 py-2">
                  <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-muted" />
                  <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-muted" />
                  <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-muted" />
                </span>
              )}
              {m === last && !m.streaming && m.quick && m.quick.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.quick.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      disabled={quickDisabled}
                      onClick={() => onQuick(q)}
                      className="rounded-full border border-line bg-bg px-4 py-2 text-sm text-muted transition-colors hover:border-ink hover:text-ink disabled:opacity-50"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ),
      )}
    </div>
  );
}
