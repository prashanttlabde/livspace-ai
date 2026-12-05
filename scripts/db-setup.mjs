// One-time (and safe to repeat): creates the two tables in your Neon database.
// Run:  node --env-file=.env.local scripts/db-setup.mjs
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Put it in .env.local first.");
  process.exit(1);
}
const sql = neon(url);
const statements = readFileSync(new URL("../lib/db/schema.sql", import.meta.url), "utf8")
  .split(";")
  .map((s) => s.replace(/--.*$/gm, "").trim())
  .filter(Boolean);
for (const s of statements) await sql.query(s);
const rows = await sql.query("select table_name from information_schema.tables where table_schema = 'public' order by 1");
console.log("Ready. Tables:", rows.map((r) => r.table_name).join(", "));
