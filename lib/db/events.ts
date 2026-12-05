import { neon } from "@neondatabase/serverless";
import { EVENT_TYPES, sanitizeMeta, SESSION_RE, type EventType } from "../events";
import { dbConfigured } from "./neon";

/** Logs one event. Never throws and never blocks the app: if the database is down, the event is skipped. */
export async function logEvent(sessionId: string | undefined, type: EventType, meta?: unknown): Promise<void> {
  if (!dbConfigured() || !EVENT_TYPES.includes(type)) return;
  const sid = sessionId && SESSION_RE.test(sessionId) ? sessionId : "anon";
  try {
    const sql = neon(process.env.DATABASE_URL!);
    await sql`insert into events (session_id, type, meta) values (${sid}, ${type}, ${JSON.stringify(sanitizeMeta(meta))}::jsonb)`;
  } catch {
    /* metrics must never break the product */
  }
}
