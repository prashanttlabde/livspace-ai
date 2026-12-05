import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SampleBanner from "@/components/SampleBanner";
import SharedQuote from "@/components/SharedQuote";
import { getQuote } from "@/lib/db/neon";
import { logEvent } from "@/lib/db/events";
import { getDict, parseLang, type Lang } from "@/lib/i18n";
import { buildLinks } from "@/lib/share";

export const metadata: Metadata = {
  title: "Shared sample quote | Clear Quote AI (student concept)",
  description: "A sample quote shared from a student project. Not a Livspace quote.",
  robots: { index: false, follow: false },
};

async function Shared({ params, lang }: { params: Promise<{ shareId: string }>; lang: Promise<Lang> }) {
  const { shareId } = await params;
  const l = await lang;
  const quote = await getQuote(shareId);
  if (!quote) notFound();
  await logEvent(undefined, "share_page_opened", { total: quote.total, lang: l });
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") || `${proto}://${host}`;
  return <SharedQuote quote={quote} links={buildLinks(quote, shareId, origin, l)} lang={l} />;
}

async function Page({ params, searchParams }: PageProps<"/q/[shareId]">) {
  const lang = parseLang((await searchParams).lang);
  const t = getDict(lang);
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <div className="h-2 bg-ink" aria-hidden="true" />
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-4">
        <div>
          <p className="whitespace-nowrap text-base font-semibold tracking-[0.22em] sm:text-xl sm:tracking-[0.32em]">CLEAR QUOTE</p>
          <span className="mt-1 block h-px w-10 bg-accent" aria-hidden="true" />
        </div>
        <Link href="/" className="rounded-md bg-ink px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-bg hover:bg-black">
          {t.buildYourOwn}
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-12">
        <p className="mb-4 rounded-lg bg-warn-soft p-3 text-center text-sm">
          {t.sampleBanner}
        </p>
        <Suspense fallback={<p className="py-20 text-center text-muted">{t.loadingQuote}</p>}>
          <Shared params={params} lang={Promise.resolve(lang)} />
        </Suspense>
      </main>
      <SampleBanner />
    </div>
  );
}

export default function SharedQuotePage(props: PageProps<"/q/[shareId]">) {
  return (
    <Suspense fallback={null}>
      <Page {...props} />
    </Suspense>
  );
}
