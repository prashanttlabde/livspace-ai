// Shared helpers for the eval runner and the merge script: CSV reading and writing, placeholders,
// amount matching. No app code runs here except the quote engine (to build the fixture and ground truth).
import { readFileSync } from "node:fs";

// ------------------------------------------------------------------ CSV (RFC 4180)

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function stringifyCsv(rows: string[][]): string {
  const q = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return rows.map((r) => r.map(q).join(",")).join("\n") + "\n";
}

export type CaseRow = Record<string, string>;

export function readCases(file: string): { header: string[]; rows: CaseRow[] } {
  const [header, ...body] = parseCsv(readFileSync(file, "utf8"));
  return { header, rows: body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""]))) };
}

export function writeCases(header: string[], rows: CaseRow[]): string {
  return stringifyCsv([header, ...rows.map((r) => header.map((h) => r[h] ?? ""))]);
}

// ------------------------------------------------------------------ amounts

export const indian = (n: number): string => n.toLocaleString("en-IN");

/** All the ways an amount may be written in a reply: ₹6,23,000 / 6,23,000 / 623000 / 6.23 lakh. */
export function amountForms(n: number): string[] {
  const lakh = Math.round(n / 1000) / 100;
  const forms = [`₹${indian(n)}`, indian(n), String(n)];
  if (n >= 100000) forms.push(`${lakh} lakh`, `${lakh} lakhs`, `${lakh}l`, `${lakh} l`);
  return forms.map((f) => f.toLowerCase());
}

/** Lower-case, curly quotes straightened, "₹ 5" closed up, Devanagari digits turned into 0-9. */
export function norm(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/₹\s+/g, "₹")
    .replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)))
    .toLowerCase();
}

// ------------------------------------------------------------------ placeholders

export type PhValue = { kind: "amount"; n: number } | { kind: "raw"; n: number } | { kind: "text"; s: string } | { kind: "list"; items: string[] };

export function display(v: PhValue): string {
  if (v.kind === "amount") return `₹${indian(v.n)}`;
  if (v.kind === "raw") return String(v.n);
  if (v.kind === "text") return v.s;
  return v.items.join(", ");
}

const PH = /\{\{([A-Z_]+)\}\}/g;

export function fill(text: string, values: Record<string, PhValue>): string {
  return text.replace(PH, (m, k: string) => (values[k] ? display(values[k]) : m));
}

/** One must_include / must_not_include item, ready to test against a reply. */
export function matcher(item: string, values: Record<string, PhValue>): { label: string; test: (reply: string) => boolean; unresolved: boolean } {
  if (item.startsWith("re:")) {
    const src = fill(item.slice(3), values);
    const unresolved = PH.test(src);
    PH.lastIndex = 0;
    let re: RegExp;
    try {
      re = new RegExp(src, "iu");
    } catch {
      re = new RegExp(src.replace(/\\u/g, "u"), "i");
    }
    return { label: item, unresolved, test: (reply) => re.test(reply.replace(/[‘’]/g, "'")) };
  }
  const whole = item.match(/^\{\{([A-Z_]+)\}\}$/);
  if (whole) {
    const v = values[whole[1]];
    if (!v) return { label: item, unresolved: true, test: () => false };
    if (v.kind === "amount" || v.kind === "raw") {
      const forms = amountForms(v.n);
      return { label: `${item} (${display(v)})`, unresolved: false, test: (reply) => forms.some((f) => norm(reply).includes(f)) };
    }
    if (v.kind === "list") return { label: `${item} (${v.items.length} items)`, unresolved: false, test: (reply) => v.items.every((x) => norm(reply).includes(norm(x))) };
    return { label: `${item}`, unresolved: false, test: (reply) => norm(reply).includes(norm(v.s)) };
  }
  const text = norm(fill(item, values));
  const unresolved = /\{\{[A-Z_]+\}\}/.test(text);
  return { label: item, unresolved, test: (reply) => norm(reply).includes(text) };
}

// ------------------------------------------------------------------ budgets (for the expected answers only)

const WORDS: Record<string, number> = { ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, cheh: 6, saat: 7, aath: 8, nau: 9, das: 10 };

/** Reads the budget out of a test message. For a range, the lower end. Returns undefined if there is none. */
export function budgetFromText(text: string): number | undefined {
  const t = norm(text).replace(/,/g, "");
  let m = t.match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*\d+(?:\.\d+)?\s*(?:lakh|lac|l)\b/);
  if (m) return Math.round(Number(m[1]) * 100000);
  m = t.match(/(\d+(?:\.\d+)?)\s*(lakh|lac|l|crore|cr)\b/);
  if (m) return Math.round(Number(m[1]) * (m[2].startsWith("c") ? 1e7 : 1e5));
  m = t.match(/\b([a-z]+)\s+lakh\b/);
  if (m && WORDS[m[1]]) return WORDS[m[1]] * 100000;
  m = t.match(/\b(\d{5,9})\b/);
  if (m) return Number(m[1]);
  return undefined;
}
