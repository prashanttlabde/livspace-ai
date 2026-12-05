import type { Quote } from "@/lib/engine";
import { bookingTerms } from "@/lib/engine";
import { inr } from "@/lib/format";
import type { ShareLinks } from "@/lib/share";
import CopyLinkButton from "./CopyLinkButton";
import LockedBar from "./LockedBar";

const pill =
  "rounded-full border border-line bg-bg px-4 py-2.5 text-sm text-muted transition-colors hover:border-ink hover:text-ink";

/** Read-only quote for the share page. Rows expand with plain <details>, so no JavaScript is needed. */
export default function SharedQuote({ quote, links }: { quote: Quote; links: ShareLinks }) {
  const b = bookingTerms();
  return (
    <article className="rounded-[20px] border border-line bg-surface p-5 sm:p-8">
      <p className="text-xs text-muted">
        {quote.inputs.bhk}BHK · {quote.inputs.city} · {quote.inputs.carpetAreaSqft} sqft · sample quote
      </p>
      <p className="mt-1 font-serif text-5xl font-semibold leading-tight">{inr(quote.total)}</p>
      <p className="text-sm text-muted">all-in, incl. GST and installation</p>

      {quote.originalTotal !== undefined && quote.originalTotal !== quote.total && (
        <p className="mt-2 text-sm text-muted">
          Original quote: <span className="line-through">{inr(quote.originalTotal)}</span>
        </p>
      )}

      <LockedBar total={quote.total} locked={quote.locked} couldChangeMax={quote.couldChange.max} reasonCount={quote.couldChange.reasons.length} />

      <ul className="mt-3 space-y-2">
        {quote.couldChange.reasons.map((r) => (
          <li key={r.name} className="rounded-lg bg-warn-soft p-3 text-sm">
            <p className="font-semibold">
              {r.name} <span className="font-normal text-muted">· up to {inr(r.max)}</span>
            </p>
            <p className="mt-0.5 text-muted">{r.text}</p>
          </li>
        ))}
      </ul>

      {(quote.fit || quote.changes) && (
        <div className="mt-4 rounded-lg bg-accent-soft p-3 text-sm">
          {quote.fit && (
            <p className="font-semibold">
              {quote.fit.overBy > 0
                ? `${inr(quote.fit.overBy)} over the ${inr(quote.fit.budget)} budget, even with the leanest options`
                : `Fitted to the ${inr(quote.fit.budget)} budget, ${inr(quote.fit.spareBy)} to spare`}
            </p>
          )}
          {quote.changes?.map((c) => (
            <p key={c.group} className="mt-1 text-muted">
              {c.from} to {c.to}, saves {inr(c.saves)}
            </p>
          ))}
        </div>
      )}

      <h2 className="mt-8 font-serif text-xl font-semibold">Items</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {quote.lines.map((l) => {
          const i = l.label.indexOf(": ");
          const name = i > 0 ? l.label.slice(0, i) : l.label;
          const sub = i > 0 ? l.label.slice(i + 2) : l.status === "partly" ? "Could change, see reasons" : "Fixed amount";
          return (
            <li key={l.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 py-3.5 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{name}</span>
                    <span className="block text-xs text-muted">{sub}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{inr(l.price)}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted transition-transform group-open:rotate-90" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </summary>
                <div className="pb-4 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">Includes</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{l.includes.map((t) => <li key={t}>{t}</li>)}</ul>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">Not included</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{l.excludes.map((t) => <li key={t}>{t}</li>)}</ul>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">Why this price</p>
                  <p className="mt-1 leading-6">{l.why}</p>
                </div>
              </details>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 rounded-lg bg-bg p-4 text-sm">
        <p className="font-semibold">Booking terms (sample)</p>
        <p className="mt-1 text-muted">
          Booking amount {inr(b.amount)}, adjusted in your final price. {b.refundWindowHours}-hour refund window. These are sample terms for a student project.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <a href={links.pdfUrl} className="rounded-md bg-ink px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-bg hover:bg-black">
          Download PDF
        </a>
        <a href={links.whatsappUrl} target="_blank" rel="noreferrer" className={pill}>
          Share on WhatsApp
        </a>
        <CopyLinkButton className={pill} url={links.url} />
      </div>
    </article>
  );
}
