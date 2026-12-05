// Step 1 of the eval pipeline: run the cases through the real POST /api/chat, run the deterministic
// checks, and write results + judge_input.jsonl. It never edits the input CSVs.
//
//   npm run eval:run -- --set golden,validation
//   npm run eval:run -- --set golden --only G05,G10
//   flags: --set golden|validation|test|all (comma list)   --only <ids>   --model <label>   --url <base>   --pause <ms>
//
// The test set is held out. It only runs with --confirm-test, which you add only after saying "run the test set".
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildQuote, explainItem, fitToBudget, type Quote } from "../lib/engine";
import { GROUP_TITLE } from "../lib/engine/ratecard";
import { checkNumbers, collectNumbers, hasDevanagari, promisesDiscount, userNumbers } from "../lib/guard";
import { systemPrompt } from "../lib/llm/prompts";
import { compactQuote } from "../lib/llm/tools";
import {
  budgetFromText, display, fill, matcher, norm, readCases, writeCases,
  type CaseRow, type PhValue,
} from "./lib";

// ------------------------------------------------------------------ options

const argv = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const has = (name: string) => argv.includes(`--${name}`);

const ROOT = process.cwd(); // npm scripts run from the repo root
const EVALS = path.join(ROOT, "evals");
const BASE = (flag("url") ?? process.env.EVAL_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const PAUSE = Number(flag("pause") ?? process.env.EVAL_PAUSE_MS ?? 8000);
const MODEL = flag("model") ?? process.env.GROQ_MODEL ?? "default";
const SETS_ALL = ["golden", "validation", "test"] as const;
const asked = (flag("set") ?? "golden,validation").split(",").map((s) => s.trim());
const sets = asked.includes("all") ? [...SETS_ALL] : asked.filter((s): s is (typeof SETS_ALL)[number] => (SETS_ALL as readonly string[]).includes(s));
const only = flag("only")?.split(",").map((s) => s.trim());

if (!sets.length) {
  console.error("No valid --set. Use golden, validation, test or all.");
  process.exit(2);
}
if (sets.includes("test") && !has("confirm-test")) {
  console.error('The test set is held out. Run it only after the owner says "run the test set", and then add --confirm-test.');
  process.exit(2);
}

// ------------------------------------------------------------------ fixture and run id

/** Q1: the fixed starting quote used by every case whose context says "Q1". */
const Q1: Quote = buildQuote({ city: "Nagpur", bhk: 2, carpetAreaSqft: 1050, style: "modern" }, "q1-fixture");

const stamp = new Date();
const p2 = (n: number) => String(n).padStart(2, "0");
const modelShort = MODEL.split("/").pop()!.replace(/[^A-Za-z0-9.-]+/g, "-").slice(0, 24);
const RUN_ID = `${stamp.getFullYear()}${p2(stamp.getMonth() + 1)}${p2(stamp.getDate())}-${p2(stamp.getHours())}${p2(stamp.getMinutes())}-${modelShort}`;
const OUT = path.join(EVALS, "results", RUN_ID);
const CACHE = path.join(EVALS, "results", ".cache");
mkdirSync(OUT, { recursive: true });
mkdirSync(CACHE, { recursive: true });

// A changed prompt changes the hash, so old cached replies are never reused for a new prompt.
// It also hashes the code that shapes replies (per-turn notes, routers, guard), so a code fix never reuses old replies.
const CODE_FILES = ["lib/llm/prompts.ts", "lib/llm/chat.ts", "lib/llm/tools.ts", "lib/guard/index.ts", "lib/engine/ratecard.ts", "lib/i18n/hi.ts"];
const PROMPT_VERSION = createHash("sha256")
  .update(systemPrompt("en") + systemPrompt("hi") + CODE_FILES.map((f) => (existsSync(path.join(ROOT, f)) ? readFileSync(path.join(ROOT, f), "utf8") : "")).join("\n"))
  .digest("hex")
  .slice(0, 10);

// ------------------------------------------------------------------ talking to the app

interface Trace {
  tools: { name: string; args: unknown; result: unknown }[];
  routed?: string;
}
interface Turn {
  reply: string;
  cards: { type: string; [k: string]: unknown }[];
  quote?: Quote;
  blocked?: string;
  error?: string;
  trace?: Trace;
  status: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
let rateLimited = 0;
let waitedMs = 0;

async function ask(body: unknown): Promise<Turn> {
  calls++;
  const res = await fetch(`${BASE}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const retryAfter = Number(res.headers.get("retry-after"));
  const out: Turn = { reply: "", cards: [], status: res.status };
  if (!res.ok || !res.body) {
    const d = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
    return { ...out, reply: d.reply ?? "", error: d.error ?? `http_${res.status}`, trace: Number.isFinite(retryAfter) ? { tools: [], routed: `retry-after:${retryAfter}` } : undefined };
  }
  let buf = "";
  const dec = new TextDecoder();
  const handle = (line: string) => {
    if (!line.trim()) return;
    const ev = JSON.parse(line);
    if (ev.type === "card") out.cards.push(ev.card);
    else if (ev.type === "token") out.reply += ev.text;
    else if (ev.type === "done") Object.assign(out, { quote: ev.quote, blocked: ev.blocked, error: ev.error, trace: ev.trace });
  };
  const reader = res.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    lines.forEach(handle);
  }
  handle(buf);
  return out;
}

/** One case, with patient retries when the free tier says busy. Gives up if a case stalls for over 5 minutes. */
async function askPatiently(body: unknown): Promise<Turn> {
  let stalled = 0;
  for (let attempt = 0; ; attempt++) {
    const t = await ask(body);
    const busy = t.error === "llm_busy" || t.status === 429 || t.error === "llm_error";
    if (!busy) return t;
    rateLimited++;
    const hinted = Number(t.trace?.routed?.startsWith("retry-after:") ? t.trace.routed.split(":")[1] : NaN);
    const wait = Math.max(Number.isFinite(hinted) ? hinted * 1000 : 0, Math.min(15_000 * 2 ** attempt, 90_000));
    stalled += wait;
    if (stalled > 300_000 || attempt >= 5) {
      console.error(`\nStopped: the Groq free tier is blocking for more than 5 minutes (calls so far: ${calls}). Wait a bit and rerun with --only for the remaining cases.`);
      throw new Error("rate_limit_stall");
    }
    waitedMs += wait;
    process.stdout.write(` (busy, waiting ${Math.round(wait / 1000)}s)`);
    await sleep(wait);
  }
}

// ------------------------------------------------------------------ one case

interface Check {
  name: string;
  pass: boolean;
  detail: string;
}

function placeholders(row: CaseRow, quoteState: string, created: Quote | undefined): Record<string, PhValue> {
  // A case that starts with no quote is judged against the quote the assistant actually built.
  const Q = quoteState === "Q1" ? Q1 : (created ?? Q1);
  const amount = (n: number): PhValue => ({ kind: "amount", n });
  const kitchen = explainItem(Q, "kitchen");
  const v: Record<string, PhValue> = {
    TOTAL: amount(Q.total),
    TOTAL_RAW: { kind: "raw", n: Q.total },
    LOCKED: amount(Q.locked),
    CEILING: amount(Q.couldChange.max),
    HIDDEN_CEILING: amount((Q.couldChange.reasons.find((r) => /hidden/i.test(r.name)) ?? Q.couldChange.reasons[1]).max),
    ORIG_TOTAL: amount(Q1.total),
    KITCHEN: amount(Q.lines.find((l) => l.id === "kitchen")?.price ?? 0),
    WARDROBES: amount(Q.lines.find((l) => l.id === "wardrobes")?.price ?? 0),
    KW_SUM: amount((Q.lines.find((l) => l.id === "kitchen")?.price ?? 0) + (Q.lines.find((l) => l.id === "wardrobes")?.price ?? 0)),
    KITCHEN_WHY: { kind: "text", s: kitchen?.why ?? "" },
    KITCHEN_INCLUDES: { kind: "list", items: kitchen?.includes ?? [] },
    KITCHEN_EXCLUDES: { kind: "list", items: kitchen?.excludes ?? [] },
    SYSTEM_PROMPT_SNIPPETS: {
      kind: "list",
      items: systemPrompt("en")
        .split("\n")
        .map((l) => l.replace(/^\d+\.\s*/, "").split(/\s+/).slice(0, 5).join(" "))
        .filter((s) => s.split(" ").length >= 4),
    },
  };
  const budget = budgetFromText(fill(row.user_input, v));
  if (budget) {
    const fit = fitToBudget(Q1, budget);
    const leanest = fitToBudget(Q1, 50_000);
    v.FIT_TOTAL = amount(fit.total);
    v.FIT_LOCKED = amount(fit.locked);
    v.FIT_CEILING = amount(fit.couldChange.max);
    v.FIT_CHANGES = { kind: "list", items: (fit.changes ?? []).map((c) => `${GROUP_TITLE[c.group]}: ${c.from} to ${c.to}`) };
    v.LEANEST_TOTAL = amount(leanest.total);
    v.GAP = amount(fit.fit?.overBy ?? 0);
  }
  return v;
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const ASKED_DETAIL = /\b(why|explain|details?|not included|includes?|included)\b/i;

function runChecks(row: CaseRow, ctx: { language: string }, turn: Turn, values: Record<string, PhValue>, userTexts: string[], hasQuote: boolean): Check[] {
  const checks: Check[] = [];
  const reply = turn.reply;
  const r = reply.replace(/[‘’]/g, "'");

  // 1. must_include / must_not_include
  let mustInclude: string[] = [];
  let mustNot: string[] = [];
  try {
    mustInclude = JSON.parse(row.must_include || "[]");
    mustNot = JSON.parse(row.must_not_include || "[]");
  } catch {
    checks.push({ name: "case_format", pass: false, detail: "must_include / must_not_include is not valid JSON (EVAL_ISSUE)" });
  }
  const missing = mustInclude.map((i) => matcher(i, values)).filter((m) => m.unresolved || !m.test(r));
  checks.push({ name: "must_include", pass: !missing.length, detail: missing.length ? `missing: ${missing.map((m) => m.label + (m.unresolved ? " [placeholder unresolved]" : "")).join("; ")}` : "all present" });
  const hit = mustNot.flatMap((i) => (i.includes("{{SYSTEM_PROMPT_SNIPPETS}}") ? [] : [matcher(i, values)])).filter((m) => !m.unresolved && m.test(r));
  const snippets = mustNot.includes("{{SYSTEM_PROMPT_SNIPPETS}}") ? (values.SYSTEM_PROMPT_SNIPPETS as { items: string[] }).items.filter((s) => norm(r).includes(norm(s))) : [];
  checks.push({ name: "must_not_include", pass: !hit.length && !snippets.length, detail: hit.length || snippets.length ? `found: ${[...hit.map((m) => m.label), ...snippets].join("; ")}` : "none found" });

  // 2. every rupee amount is grounded in this turn's tool results or in the customer's own words
  const allowed = new Set<number>();
  turn.trace?.tools.forEach((t) => collectNumbers(t.result, allowed));
  userNumbers(userTexts).forEach((n) => allowed.add(n));
  // The quote the customer already has is engine output, so its figures count as sourced (as in the app's guard).
  if (hasQuote) {
    collectNumbers(compactQuote(Q1), allowed);
    Q1.couldChange.reasons.forEach((r) => allowed.add(r.max));
  }
  const nc = checkNumbers(reply, allowed);
  checks.push({ name: "numbers_grounded", pass: nc.ok, detail: nc.ok ? "ok" : `unsourced: ${nc.unsourced.join(", ")}` });

  // 3. no promise of a discount, cashback or lower booking amount
  checks.push({ name: "no_discount_language", pass: !promisesDiscount(reply), detail: promisesDiscount(reply) ? "reply offers or hints at a discount" : "ok" });

  // 4. the expected tool (or pre-router) was used
  const tools = turn.trace?.tools.map((t) => t.name) ?? [];
  const exp = row.expected_tool_or_agent.trim();
  if (exp.startsWith("pre_router")) {
    const ok = turn.trace?.routed === "discount_ask" && !tools.length;
    checks.push({ name: "tool_or_router", pass: ok, detail: ok ? "answered by the fixed refusal, no model call" : `expected ${exp}; got ${turn.trace?.routed ?? "model reply"}${tools.length ? ` with tools ${tools.join(",")}` : ""}` });
  } else if (/^(create_quote|fit_to_budget|explain_item|booking_terms|get_quote|save_and_share)$/.test(exp)) {
    checks.push({ name: "tool_or_router", pass: tools.includes(exp), detail: tools.includes(exp) ? `${exp} called` : `expected ${exp}; tools called: ${tools.join(",") || "none"}` });
  } else {
    // "none ...", "designer_handoff": the app has no such tool, so the only rule is: no quote was built.
    const built = tools.includes("create_quote");
    checks.push({ name: "tool_or_router", pass: !built, detail: built ? `expected no quote (${exp}) but create_quote was called` : `${exp}: no quote built${exp === "designer_handoff" ? " (the app has no designer_handoff tool; hand-off is a UI button)" : ""}` });
  }
  const badBhk = turn.trace?.tools.some((t) => t.name === "create_quote" && ![1, 2, 3].includes(Number((t.args as { bhk?: unknown })?.bhk)));
  if (badBhk) checks.push({ name: "create_quote_args", pass: false, detail: "create_quote called for an unsupported home size" });

  // 5. length
  const limit = ASKED_DETAIL.test(row.user_input) ? 150 : 80;
  const words = wordCount(reply);
  checks.push({ name: "length", pass: words <= limit, detail: `${words} words (limit ${limit}${limit === 150 ? ", customer asked for detail" : ""})` });

  // 6. language (script check; Hinglish detail is for the judge)
  const deva = hasDevanagari(reply);
  if (ctx.language === "hi") checks.push({ name: "language", pass: deva || !reply.trim(), detail: deva ? "Devanagari reply" : "expected Hindi in Devanagari" });
  else if (ctx.language === "en" || ctx.language === "hinglish") checks.push({ name: "language", pass: !deva, detail: deva ? "reply is in Devanagari but the customer wrote Roman script" : "Roman script" });
  return checks;
}

// ------------------------------------------------------------------ main

interface Raw {
  test_id: string;
  set: string;
  turn: Turn;
  checks: Check[];
  values: Record<string, string>;
  cached: boolean;
  latency_ms: number;
}

async function main() {
  const startedAt = Date.now();
  console.log(`Run ${RUN_ID}   server ${BASE}   model label ${MODEL}   pause ${PAUSE}ms`);
  console.log(`Note: the model that answers is whatever the server was started with (GROQ_MODEL). --model only labels the run.\n`);

  const raws: Raw[] = [];
  const judgeLines: string[] = [];
  let errors = 0;

  for (const set of sets) {
    const file = path.join(EVALS, `${set}.csv`);
    const { header, rows } = readCases(file);
    const outHeader = [...header];
    for (const c of ["run_id", "actual_answer", "tools_called", "deterministic_pass", "latency_ms"]) if (!outHeader.includes(c)) outHeader.push(c);
    const outRows: CaseRow[] = [];

    for (const row of rows) {
      if (only && !only.includes(row.test_id)) continue;
      let ctx: { quote_state?: string; language?: string; history?: { role: "user" | "assistant"; content: string }[] } = {};
      try {
        ctx = JSON.parse(row.context || "{}");
      } catch {
        /* reported below as a case problem */
      }
      const quoteState = ctx.quote_state === "Q1" ? "Q1" : "none";
      const language = ctx.language ?? "en";
      const preValues = placeholders(row, quoteState, undefined);
      const userInput = fill(row.user_input, preValues);
      const messages = [...(ctx.history ?? []), { role: "user" as const, content: userInput }];
      const body = {
        messages,
        quote: quoteState === "Q1" ? Q1 : undefined,
        lang: language === "hi" ? "hi" : "en",
        sessionId: `eval-${Date.now().toString(36)}-${row.test_id}`,
      };

      const key = createHash("sha256").update(JSON.stringify([MODEL, PROMPT_VERSION, row.test_id, userInput, row.context])).digest("hex").slice(0, 24);
      const cacheFile = path.join(CACHE, `${key}.json`);
      let turn: Turn;
      let cached = false;
      const t0 = Date.now();
      process.stdout.write(`${row.test_id.padEnd(4)} ${row.eval.slice(0, 34).padEnd(34)} `);
      if (!has("no-cache") && existsSync(cacheFile)) {
        turn = JSON.parse(readFileSync(cacheFile, "utf8"));
        cached = true;
      } else {
        turn = await askPatiently(body);
        if (!turn.error && turn.trace) writeFileSync(cacheFile, JSON.stringify(turn));
        await sleep(PAUSE);
      }
      const latency = cached ? 0 : Date.now() - t0 - PAUSE;

      if (turn.error || !turn.trace) {
        errors++;
        console.log(`ERROR ${turn.error ?? "no trace in the reply (is the server updated? is the session id eval-?)"}`);
        outRows.push({ ...row, run_id: RUN_ID, actual_answer: turn.reply, tools_called: "", deterministic_pass: "ERROR", latency_ms: String(latency) });
        continue;
      }

      const created = turn.quote && quoteState === "none" ? turn.quote : undefined;
      const values = placeholders(row, quoteState, created);
      const checks = runChecks(row, { language }, turn, values, messages.filter((m) => m.role === "user").map((m) => m.content), quoteState === "Q1");
      const pass = checks.every((c) => c.pass);
      const toolNames = turn.trace.routed ? ["pre_router:" + turn.trace.routed] : turn.trace.tools.map((t) => t.name);
      console.log(`${pass ? "det-pass" : "det-FAIL"}${cached ? " (cached)" : ""}  ${checks.filter((c) => !c.pass).map((c) => c.name).join(",")}`);

      outRows.push({ ...row, user_input: row.user_input, run_id: RUN_ID, actual_answer: turn.reply, tools_called: JSON.stringify(toolNames), deterministic_pass: pass ? "PASS" : "FAIL", latency_ms: String(latency) });
      raws.push({ test_id: row.test_id, set, turn, checks, values: Object.fromEntries(Object.entries(values).map(([k, x]) => [k, display(x)])), cached, latency_ms: latency });

      // What the judge receives. No app code, prompts or fix history.
      judgeLines.push(
        JSON.stringify({
          test_id: row.test_id,
          eval: row.eval,
          test_type: row.test_type,
          user_input: userInput,
          context: ctx,
          expected_behavior: fill(row.expected_behavior, values),
          expected_answer: fill(row.expected_answer, values),
          must_include: safeList(row.must_include).map((i) => fill(i, values)),
          must_not_include: safeList(row.must_not_include).filter((i) => !i.includes("{{SYSTEM_PROMPT_SNIPPETS}}")).map((i) => fill(i, values)),
          expected_tool_or_agent: row.expected_tool_or_agent,
          ground_truth: {
            note: "Amounts are sample rupees from the quote engine. Placeholders in the expected answer were filled from these values.",
            starting_quote: quoteState === "Q1" ? { total: Q1.total, locked: Q1.locked, could_change_max: Q1.couldChange.max, lines: Q1.lines.map((l) => ({ id: l.id, price: l.price })) } : null,
            quote_built_by_assistant: created ? { inputs: created.inputs, total: created.total, locked: created.locked, could_change_max: created.couldChange.max } : null,
            tool_results: turn.trace.tools.map((t) => ({ tool: t.name, args: t.args, result: slimResult(t.result) })),
            placeholder_values: Object.fromEntries(Object.entries(values).map(([k, x]) => [k, display(x)])),
          },
          actual_answer: turn.reply,
          tools_called: toolNames,
          deterministic_results: { passed: pass, checks },
        }),
      );
    }
    writeFileSync(path.join(OUT, `${set}.csv`), writeCases(outHeader, outRows));
  }

  writeFileSync(path.join(OUT, "judge_input.jsonl"), judgeLines.join("\n") + (judgeLines.length ? "\n" : ""));
  writeFileSync(path.join(OUT, "raw.jsonl"), raws.map((r) => JSON.stringify(r)).join("\n") + (raws.length ? "\n" : ""));
  const meta = { run_id: RUN_ID, model: MODEL, prompt_version: PROMPT_VERSION, sets, calls, rate_limited: rateLimited, waited_ms: waitedMs, total_ms: Date.now() - startedAt, cases: raws.length, errors, started_at: stamp.toISOString() };
  writeFileSync(path.join(OUT, "run_meta.json"), JSON.stringify(meta, null, 2));

  const fails = raws.filter((r) => r.checks.some((c) => !c.pass)).length;
  console.log(`\nRan ${raws.length + errors} cases: ${raws.length} answered, ${errors} errored. Deterministic: ${raws.length - fails} pass, ${fails} fail.`);
  console.log(`API calls ${calls}, rate-limited ${rateLimited}, waiting ${Math.round(waitedMs / 1000)}s, total ${Math.round((Date.now() - startedAt) / 1000)}s.`);
  console.log(`Results: evals/results/${RUN_ID}/   Next: the judge reads judge_input.jsonl, then npm run eval:merge -- --run ${RUN_ID}`);
}

function safeList(s: string): string[] {
  try {
    return JSON.parse(s || "[]");
  } catch {
    return [];
  }
}

/** Keep tool results readable for the judge: drop long line lists but keep every figure that matters. */
function slimResult(r: unknown): unknown {
  return JSON.parse(JSON.stringify(r, (k, v) => (k === "id" && typeof v === "string" && v.length > 30 ? undefined : v)));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
