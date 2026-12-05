"use client";

import { useEffect, type Ref } from "react";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled?: boolean;
  variant: "hero" | "dock";
  inputRef?: Ref<HTMLTextAreaElement>;
  id: string;
}

const MAX_HEIGHT = 112; // about 4 lines

export default function AskBar({ value, onChange, onSend, disabled, variant, inputRef, id }: Props) {
  // Grow the box with the text, up to 4 lines.
  useEffect(() => {
    const el = document.getElementById(id) as HTMLTextAreaElement | null;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, MAX_HEIGHT) + "px";
  }, [value, id]);

  const canSend = value.trim().length > 0 && !disabled;
  const hero = variant === "hero";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSend();
      }}
      className={
        hero
          ? "flex w-full items-end gap-3 rounded-2xl border border-line bg-surface p-3 shadow-[0_8px_30px_rgba(0,0,0,0.18)] focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/40"
          : "flex w-full items-end gap-2 border-t border-line bg-bg p-3 focus-within:bg-surface"
      }
    >
      <label htmlFor={id} className="sr-only">
        Ask Clear Quote AI about your home interiors quote
      </label>
      <textarea
        id={id}
        ref={inputRef}
        rows={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) onSend();
          }
        }}
        maxLength={600}
        placeholder={hero ? "Tell me about your home, e.g. 2BHK in Nagpur, budget ₹5 lakh…" : "Type your message…"}
        className={`min-h-[44px] w-full resize-none bg-transparent px-2 py-2.5 text-[15px] leading-6 text-ink placeholder:text-muted/80 focus:outline-none ${
          hero ? "" : "rounded-full bg-field px-4 focus:bg-field"
        }`}
        style={{ maxHeight: MAX_HEIGHT }}
      />
      <button
        type="submit"
        disabled={!canSend}
        aria-label="Send message"
        className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-bg transition-opacity disabled:cursor-not-allowed disabled:opacity-30"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    </form>
  );
}
