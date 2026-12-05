import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { neon } from "@neondatabase/serverless";
import { dbConfigured } from "@/lib/db/neon";
import { computeMetrics, type EventRow } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Demo metrics | Clear Quote AI (student concept)",
  robots: { index: false, follow: false },
};

const pct = (v: number | null) => (v === null ? "n/a" : `${Math.round(v * 100)}%`);
const num = (v: number | null) => (v === null ? "n/a" : v.toFixed(2));

async function Numbers() {
  if (!dbConfigured()) return <p className="rounded-lg bg-warn-soft p-4">The database is not connected, so there are no metrics to show.</p>;
  let rows: EventRow[];
  try {
    const sql = neon(process.env.DATABASE_URL!);
    rows = (await sql`select session_id, type, meta from events where created_at > now() - interval '30 days' and session_id not like 'eval-%' order by id desc limit 20000`) as EventRow[];
  } catch {
    return <p className="rounded-lg bg-warn-soft p-4">Couldn&apos;t read the events right now. Please try again later.</p>;
  }
  const m = computeMetrics(rows);
  const tiles: [string, string, string][] = [
    ["Chats opened", String(m.chatsOpened), "sessions that sent a first message"],
    ["Quotes created", String(m.quotes), "from chat or buttons"],
    ["Chats that reached a quote", pct(m.chatToQuoteRate), "of chats opened"],
    ["Quote sessions that set a budget", pct(m.budgetRate), "of sessions with a quote"],
    ["Applied fits at or under budget", pct(m.withinBudgetRate), "of applied budget fits"],
    ["Shares per quote", num(m.sharesPerQuote), "WhatsApp shares + PDFs"],
    ["Guard blocks", String(m.guardBlocks), "replies the safety check replaced"],
    ["Designer hand-offs", String(m.counts.designer_handoff_clicked), "demo button clicks"],
  ];
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {tiles.map(([label, value, note]) => (
          <li key={label} className="rounded-card border border-line bg-surface p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 font-serif text-3xl font-semibold">{value}</p>
            <p className="text-xs text-muted">{note}</p>
          </li>
        ))}
      </ul>
      <h2 className="mt-8 font-serif text-xl font-semibold">All events, last 30 days</h2>
      <table className="mt-2 w-full text-sm">
        <tbody className="divide-y divide-line border-y border-line">
          {Object.entries(m.counts).map(([k, v]) => (
            <tr key={k}>
              <td className="py-2 font-mono text-xs">{k}</td>
              <td className="py-2 text-right tabular-nums">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted">{m.totalEvents} events from {m.sessions} random sessions.</p>
    </>
  );
}

export default function MetricsPage() {
  return (
    <div className="min-h-screen bg-bg">
      <div className="mx-auto max-w-3xl px-5 py-8">
        <Link href="/" className="text-sm text-accent underline">Back to the demo</Link>
        <h1 className="mt-3 font-serif text-3xl font-semibold">Demo metrics</h1>
        <p className="mt-1 mb-5 rounded-lg bg-warn-soft p-3 text-sm">Demo data from a student project. No personal details are stored, only random session ids and counts.</p>
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Numbers />
        </Suspense>
      </div>
    </div>
  );
}
