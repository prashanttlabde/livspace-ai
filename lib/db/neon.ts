import { neon } from "@neondatabase/serverless";
import { rehydrateQuote, type Quote } from "../engine";

export const dbConfigured = (): boolean => Boolean(process.env.DATABASE_URL);

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"; // no look-alike characters
export const SHARE_ID_RE = /^[A-Za-z0-9]{10}$/;

/** 10 random characters. No personal data in it. */
export function newShareId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** Saves the quote (engine output only) and returns its share id. Throws if the database is not configured. */
export async function saveQuote(quote: Quote): Promise<string> {
  if (!dbConfigured()) throw new Error("db_not_configured");
  const sql = neon(process.env.DATABASE_URL!);
  const payload = JSON.stringify(quote);
  for (let attempt = 0; attempt < 4; attempt++) {
    const shareId = newShareId();
    const rows = await sql`
      insert into quotes (share_id, payload) values (${shareId}, ${payload}::jsonb)
      on conflict (share_id) do nothing
      returning share_id`;
    if (rows.length) return shareId;
  }
  throw new Error("share_id_collision");
}

/** Loads a saved quote, rebuilt from its inputs so every number comes from the engine again. */
export async function getQuote(shareId: string): Promise<Quote | null> {
  if (!dbConfigured() || !SHARE_ID_RE.test(shareId)) return null;
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql`select payload from quotes where share_id = ${shareId} limit 1`;
  return rows.length ? (rehydrateQuote(rows[0].payload) ?? null) : null;
}
