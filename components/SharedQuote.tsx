import type { Quote } from "@/lib/engine";
import { bookingTerms } from "@/lib/engine";
import { inr } from "@/lib/format";
import { cityLabel, getDict, localizeLine, localizeReason, optionLabel, type Lang } from "@/lib/i18n";
import type { ShareLinks } from "@/lib/share";
import CopyLinkButton from "./CopyLinkButton";
import LockedBar from "./LockedBar";

const pill =
  "rounded-full border border-line bg-bg px-4 py-2.5 text-sm text-muted transition-colors hover:border-ink hover:text-ink";

/** Read-only quote for the share page. Rows expand with plain <details>, so no JavaScript is needed. */
export default function SharedQuote({ quote, links, lang = "en" }: { quote: Quote; links: ShareLinks; lang?: Lang }) {
  const t = getDict(lang);
  const b = bookingTerms();
  return (
    <article className="rounded-[20px] border border-line bg-surface p-5 sm:p-8">
      <p className="text-xs text-muted">
        {quote.inputs.bhk}BHK · {cityLabel(quote.inputs.city, lang)} · {quote.inputs.carpetAreaSqft} sqft · {t.sampleQuoteWord}
      </p>
      <p className="mt-1 font-serif text-5xl font-semibold leading-tight">{inr(quote.total)}</p>
      <p className="text-sm text-muted">{t.allIn}</p>

      {quote.originalTotal !== undefined && quote.originalTotal !== quote.total && (
        <p className="mt-2 text-sm text-muted">
          {t.originalQuote} <span className="line-through">{inr(quote.originalTotal)}</span>
        </p>
      )}

      <LockedBar t={t} total={quote.total} locked={quote.locked} couldChangeMax={quote.couldChange.max} reasonCount={quote.couldChange.reasons.length} />

      <ul className="mt-3 space-y-2">
        {quote.couldChange.reasons.map((r) => {
          const loc = localizeReason(r, lang);
          return (
            <li key={r.name} className="rounded-lg bg-warn-soft p-3 text-sm">
              <p className="font-semibold">
                {loc.name} <span className="font-normal text-muted">· {t.upTo} {inr(r.max)}</span>
              </p>
              <p className="mt-0.5 text-muted">{loc.text}</p>
            </li>
          );
        })}
      </ul>

      {(quote.fit || quote.changes) && (
        <div className="mt-4 rounded-lg bg-accent-soft p-3 text-sm">
          {quote.fit && (
            <p className="font-semibold">
              {quote.fit.overBy > 0 ? t.leanestOverShort(inr(quote.fit.overBy)) : t.fittedTo(inr(quote.fit.budget), inr(quote.fit.spareBy))}
            </p>
          )}
          {quote.changes?.map((c) => (
            <p key={c.group} className="mt-1 text-muted">
              {t.groupTier(t.group[c.group], optionLabel(c.group, c.fromTier, c.from, lang), optionLabel(c.group, c.toTier, c.to, lang))}, {t.savesAmount(inr(c.saves))}
            </p>
          ))}
        </div>
      )}

      <h2 className="mt-8 font-serif text-xl font-semibold">{t.items}</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {quote.lines.map((l) => {
          const loc = localizeLine(l, lang);
          const name = loc.name;
          const sub = loc.sub;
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
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t.includes}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{loc.includes.map((x) => <li key={x}>{x}</li>)}</ul>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">{t.notIncluded}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{loc.excludes.map((x) => <li key={x}>{x}</li>)}</ul>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">{t.whyThisPriceHeading}</p>
                  <p className="mt-1 leading-6">{loc.why}</p>
                </div>
              </details>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 rounded-lg bg-bg p-4 text-sm">
        <p className="font-semibold">{t.bookingTitle}</p>
        <p className="mt-1 text-muted">
          {t.bookingText(inr(b.amount), b.refundWindowHours)}
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <a href={links.pdfUrl} className="rounded-md bg-ink px-5 py-3 text-[13px] font-semibold uppercase tracking-wider text-bg hover:bg-black">
          {t.downloadPdf}
        </a>
        <a href={links.whatsappUrl} target="_blank" rel="noreferrer" className={pill}>
          {t.shareWhatsapp}
        </a>
        <CopyLinkButton className={pill} url={links.url} />
      </div>
    </article>
  );
}
