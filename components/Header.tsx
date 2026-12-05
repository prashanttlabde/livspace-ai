"use client";

export default function Header({ started, onNewChat, onDesigner }: { started: boolean; onNewChat: () => void; onDesigner: () => void }) {
  return (
    <>
      <div className="h-2 bg-ink" aria-hidden="true" />
      <header className="bg-bg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div>
            <p className="whitespace-nowrap text-base font-semibold tracking-[0.22em] text-ink sm:text-xl sm:tracking-[0.32em]">CLEAR QUOTE</p>
            <span className="mt-1 block h-px w-10 bg-accent" aria-hidden="true" />
            <p className="mt-1 hidden text-[11px] text-muted sm:block">student concept for a home-interiors brand</p>
          </div>
          <button
            type="button"
            onClick={started ? onNewChat : onDesigner}
            className={`whitespace-nowrap rounded-md bg-ink px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-bg hover:bg-black sm:px-5 sm:text-[13px] ${started ? "hidden md:inline-flex" : ""}`}
          >
            {started ? "New chat" : "Talk to a designer"}
          </button>
        </div>
      </header>
    </>
  );
}
