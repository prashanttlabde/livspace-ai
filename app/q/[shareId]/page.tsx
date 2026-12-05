import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SampleBanner from "@/components/SampleBanner";
import SharedQuote from "@/components/SharedQuote";
import { getQuote } from "@/lib/db/neon";
import { buildLinks } from "@/lib/share";

export const metadata: Metadata = {
  title: "Shared sample quote | Clear Quote AI (student concept)",
  description: "A sample quote shared from a student project. Not a Livspace quote.",
  robots: { index: false, follow: false },
};

async function Shared({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  const quote = await getQuote(shareId);
  if (!quote) notFound();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") || `${proto}://${host}`;
  return <SharedQuote quote={quote} links={buildLinks(quote, shareId, origin)} />;
}

export default function SharedQuotePage(props: PageProps<"/q/[shareId]">) {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <div className="h-2 bg-ink" aria-hidden="true" />
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-4">
        <div>
          <p className="whitespace-nowrap text-base font-semibold tracking-[0.22em] sm:text-xl sm:tracking-[0.32em]">CLEAR QUOTE</p>
          <span className="mt-1 block h-px w-10 bg-accent" aria-hidden="true" />
        </div>
        <Link href="/" className="rounded-md bg-ink px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-bg hover:bg-black">
          Build your own
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-12">
        <p className="mb-4 rounded-lg bg-warn-soft p-3 text-center text-sm">
          Sample prices for a student project. Not a Livspace quote.
        </p>
        <Suspense fallback={<p className="py-20 text-center text-muted">Loading the quote…</p>}>
          <Shared params={props.params} />
        </Suspense>
      </main>
      <SampleBanner />
    </div>
  );
}
