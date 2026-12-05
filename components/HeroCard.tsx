"use client";

import type { ReactNode, Ref } from "react";
import AskBar from "./AskBar";
import Chips, { type Chip } from "./Chips";

const TRUST = ["All-in price", "Fits your budget", "PDF + WhatsApp"];

export default function HeroCard({
  started,
  input,
  onInput,
  onSend,
  busy,
  starters,
  inputRef,
  children,
}: {
  started: boolean;
  input: string;
  onInput: (v: string) => void;
  onSend: () => void;
  busy: boolean;
  starters: Chip[];
  inputRef: Ref<HTMLTextAreaElement>;
  /** The chat canvas, shown under the one-line headline once a chat has started. */
  children?: ReactNode;
}) {
  return (
    <section
      className="bg-[radial-gradient(ellipse_at_70%_20%,#6b4a3b_0%,#3a2f2a_45%,#2B2622_100%)] text-white"
      aria-labelledby="hero-title"
    >
      <div className={`mx-auto max-w-5xl px-5 text-center sm:px-8 ${started ? "pb-0 pt-8 sm:pt-10" : "pb-14 pt-14 sm:pb-20 sm:pt-20"}`}>
        <h1
          id="hero-title"
          className={`text-balance font-serif font-medium leading-[1.12] ${started ? "text-2xl sm:text-3xl" : "text-[2.1rem] sm:text-5xl lg:text-[3.4rem]"}`}
        >
          Know your final number <em className="italic">before you book</em>
        </h1>

        {!started && (
          <>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
              Ask anything about your home interiors quote. Build one in minutes, fit it to your budget, and share it with your family.
            </p>
            <div className="mx-auto mt-8 max-w-[720px]">
              <AskBar id="ask-hero" variant="hero" value={input} onChange={onInput} onSend={onSend} disabled={busy} inputRef={inputRef} />
              <p className="mt-3 text-xs text-white/75">Sample prices for a student project. Never offers discounts.</p>
              <div className="mt-4 rounded-2xl bg-bg/95 p-3">
                <Chips chips={starters} />
              </div>
              <ul className="mt-5 flex flex-wrap justify-center gap-2" aria-label="What you get">
                {TRUST.map((t) => (
                  <li key={t} className="rounded-full border border-white/30 px-3 py-1 text-xs text-white/90">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
      {started ? <div className="px-4 pb-10 pt-6 sm:px-6">{children}</div> : null}
    </section>
  );
}
