import type { Dict } from "@/lib/i18n";
import { inr } from "@/lib/format";

/** The two-part bar: dark = locked, terracotta = could change. Works from server and client components. */
export default function LockedBar({ t, total, locked, couldChangeMax, reasonCount, children }: {
  t: Dict;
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
        aria-label={`${t.locked} ${inr(locked)}, ${t.couldChangeUpTo} ${inr(couldChangeMax)}`}
      >
        <div className="bg-ink" style={{ width: `${lockedPct}%` }} />
        <div className="bg-accent" style={{ width: `${100 - lockedPct}%`, minWidth: couldChangeMax > 0 ? 6 : 0 }} />
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-ink align-middle" aria-hidden="true" />
          {t.locked} <strong className="font-semibold">{inr(locked)}</strong>
        </p>
        <p>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-accent align-middle" aria-hidden="true" />
          {t.couldChangeUpTo} <strong className="font-semibold">{inr(couldChangeMax)}</strong>, {t.forWord} {children ?? t.namedReasons(reasonCount)}
        </p>
      </div>
    </>
  );
}
