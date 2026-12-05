import { inr } from "@/lib/format";

/** The two-part bar: dark = locked, terracotta = could change. */
export default function LockedBar({ total, locked, couldChangeMax, reasonCount, children }: {
  total: number;
  locked: number;
  couldChangeMax: number;
  reasonCount: number;
  /** Replaces the "N named reasons" text, e.g. with an expand button. */
  children?: React.ReactNode;
}) {
  const lockedPct = total > 0 ? Math.max(0, Math.min(100, (locked / total) * 100)) : 100;
  return (
    <>
      <div
        className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-field"
        role="img"
        aria-label={`Locked ${inr(locked)}, could change up to ${inr(couldChangeMax)}`}
      >
        <div className="bg-ink" style={{ width: `${lockedPct}%` }} />
        <div className="bg-accent" style={{ width: `${100 - lockedPct}%`, minWidth: couldChangeMax > 0 ? 6 : 0 }} />
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-ink align-middle" aria-hidden="true" />
          Locked <strong className="font-semibold">{inr(locked)}</strong>
        </p>
        <p>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-accent align-middle" aria-hidden="true" />
          Could change up to <strong className="font-semibold">{inr(couldChangeMax)}</strong>, for {children ?? `${reasonCount} named reasons`}
        </p>
      </div>
    </>
  );
}
