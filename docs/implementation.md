# implementation.md: Clear Quote AI

Companion to `PRD.md` and `UI_DESIGN.md`. The agent follows this file phase by phase, asking me before each phase.

## 1. Architecture

```
┌────────────────────────── Browser ──────────────────────────┐
│ Home page (static Livspace-style)                            │
│ AskBar (hero) → ChatCanvas: messages, chips, QuoteCard, ItemSheet│
│ /q/[shareId] share page      "Download PDF"  "WhatsApp"      │
└───────┬───────────────┬───────────────────────┬──────────────┘
        │ /api/chat     │ /api/quote|fit|explain │ /api/pdf/[id]
        ▼               ▼  (deterministic, no LLM)▼
┌──────────────┐   ┌─────────────────────────────────────────┐
│ chat route   │──▶│ lib/engine: rate card, buildQuote,       │
│ LLM loop     │   │ fitToBudget, explainItem, couldChange    │
│ (max 4 tool  │   └─────────────────────────────────────────┘
│  rounds)     │   ┌───────────────┐   ┌─────────────────────┐
│              │──▶│ lib/guard     │   │ lib/pdf (pdf-lib)   │
└──────┬───────┘   └───────────────┘   └─────────────────────┘
       │ Groq API (free tier)                 │
       ▼                                      ▼
   LLM model                         Neon Postgres: quotes, events
```

Principle: **the engine is the single source of truth for every number.** The LLM decides what to call and how to phrase; it never calculates.

## 2. Folder structure
```
/app
  page.tsx                  home page with <ChatWidget/>
  q/[shareId]/page.tsx      shared quote page (read-only)
  metrics/page.tsx          small metrics page (Phase 7)
  api/chat/route.ts
  api/quote/route.ts
  api/fit/route.ts
  api/explain/route.ts
  api/share/route.ts
  api/pdf/[shareId]/route.ts
  api/event/route.ts
/components  AskBar, Chips, ChatCanvas, Launcher, MessageList, QuoteCard, ItemSheet, BudgetPanel, SampleBanner, HeroCard
/public/design-reference  (local only, git-ignored: my reference screenshots)
/lib
  engine/ratecard.ts  engine/quote.ts  engine/fit.ts  engine/explain.ts  engine/types.ts
  llm/groq.ts  llm/tools.ts  llm/prompts.ts
  guard/index.ts            discount refusal, number check
  db/neon.ts  db/schema.sql
  pdf/quotePdf.ts
  i18n/en.ts  i18n/hi.ts
/tests  engine.test.ts  guard.test.ts
/scripts  chat-eval.ts (Phase 8)
/docs  PRD.md  implementation.md
.env.example  README.md
```

## 3. Environment variables (names only in git)
```
GROQ_API_KEY=
GROQ_MODEL=            # pick a current free model that supports tool calling; check the Groq console and ask me before choosing
DATABASE_URL=          # Neon connection string
NEXT_PUBLIC_APP_URL=
```

## 4. Data model (Neon)
```sql
create table quotes (
  id uuid primary key default gen_random_uuid(),
  share_id text unique not null,          -- 10-char random
  payload jsonb not null,                 -- full quote result from the engine
  created_at timestamptz default now()
);
create table events (
  id bigserial primary key,
  session_id text not null,               -- random per browser, no personal data
  type text not null,                     -- see section 7
  meta jsonb default '{}',
  created_at timestamptz default now()
);
create index on events (type, created_at);
```
Delete quotes older than 30 days (a note in the README is enough; no cron needed).

## 5. Quote engine (pure TypeScript)
**Input:** `{ city, bhk: 1|2|3, carpetAreaSqft, scope: { kitchen, wardrobes, tvUnit, falseCeiling }, style }`.

**Rate card (sample):** for each group (kitchen, wardrobes, tv unit, false ceiling and lighting) three options from premium to lean, each with `id, label, price (₹), includes[], excludes[], why`. Price scales with BHK and area through a simple multiplier (agree values with me in Phase 1). Fixed items: civil and electrical points, installation and site management. City multiplier: metro 1.0, tier-2 0.9, tier-3 0.85.

**Output `Quote`:**
```ts
{ id, inputs, lines: [{ id, group, optionId, label, price, status: 'locked' | 'partly', includes, excludes, why }],
  total, locked, couldChange: { max, reasons: [{ name, max, text }] },
  originalTotal?, changes?: [{ group, from, to, saves }] }
```
**Could-change rule:** `max = round(5% of total, to 1,000)`, split 40% "walls differ from the plan (re-measure)" and 60% "hidden damage behind walls (photos + your approval first)". Only the civil and electrical line is "partly". Everything else is locked. Total includes GST and installation.

**Budget-fit (`fitToBudget(quote, budget)`):** while total > budget, pick the single group downgrade that is the smallest saving that still closes the gap; if none closes it, take the largest saving and repeat. Never touch fixed items. Never reduce the booking amount or apply any discount. If the leanest version is still above budget, return it with the gap and say so honestly. Keep `originalTotal` and the list of changes.

**Booking terms (sample):** booking amount ₹25,000, adjusted in the price, 48-hour refund window, labelled sample.

Unit tests: totals add up; locked + could-change ceiling is consistent; fit never exceeds the original total; fit never changes fixed items; leanest-over-budget case; city multiplier.

## 6. LLM layer
- Client: `groq-sdk`, one `chat.completions.create` with `tools`, temperature low (0.2).
- **Tools** (JSON schemas in `lib/llm/tools.ts`):
  - `create_quote(city, bhk, carpetAreaSqft, scope, style)`
  - `explain_item(lineId)`
  - `fit_to_budget(budget)`  (works on the current quote)
  - `booking_terms()`
  - `save_and_share()`  returns `{shareId, url, whatsappUrl, pdfUrl}`
- **Streaming:** `/api/chat` returns a stream of newline-delimited JSON events: `{type:'card', card}` (quote card, budget panel, share row) as soon as a tool returns, then `{type:'token', text}` for the reply, then `{type:'done'}`. Run the tool rounds first, then stream the final reply (Groq supports `stream: true`). The number check runs on the full reply, so buffer the text per sentence and only release sentences that pass.
- **Loop:** send messages and tools; if the model calls tools, run them through the engine, append results, call again; stop after 4 rounds or a plain reply.
- **Conversation state:** the client sends the last ~10 messages plus the current `Quote` object; the server stays stateless.
- **System prompt (`prompts.ts`), in short:** You are Clear Quote AI for a home-interiors company (sample data). Ask one question at a time (city, home type, rooms, budget). Never state a price you did not get from a tool. Never offer or promise a discount, cashback or lower booking amount; if asked, say you can't, offer to fit the scope to their budget or connect a designer. Say what is locked and what could change. If unsure, say so and offer a designer. Reply in the user's language (English or Hindi). Keep replies under 80 words unless asked to explain.
- **Guard (`lib/guard`):** (a) number check: extract every ₹ amount from the draft reply; each must match a value in this turn's tool results (allow lakhs/₹ formats); if not, replace the reply with a safe fallback and log `guard_blocked`; (b) discount check: if the reply contains discount/cashback promises, replace it; (c) rate limit and error handling: show a friendly message and keep the chips working.
- Use different small prompts per job (chat, item explanation, quote comparison) rather than one huge prompt.

## 7. Events (for metrics; no personal data)
`chat_opened, entry_chip_clicked, quote_created, item_explained, budget_set, budget_fit_applied, pdf_downloaded, whatsapp_shared, share_page_opened, booking_terms_viewed, designer_handoff_clicked, guard_blocked, llm_error, language_hindi`. Each with `session_id` and a small `meta` (for example total, budget, fitted total).
Metrics page (Phase 7) shows counts, chats-to-quote rate, % that set a budget, % that end at or under budget, shares per quote, and guard blocks. Label it "demo data".

## 8. Phases in detail
Every phase ends with the format in MASTER_PROMPT section 3 and asks me what to do next.

**Phase 0: Setup.** Create the Next.js + TypeScript + Tailwind app, git repo, push to GitHub, `.env.example`, `docs/` with PRD and this file, Vitest. Deploy a hello-world page to Vercel. Check: the public URL opens.

**Phase 1: Engine.** Write types, sample rate card, `buildQuote`, `couldChange`, `explainItem`, `fitToBudget`, tests. Check: `npm test` passes; a small script prints a quote for a 2BHK in Nagpur.

**Phase 2: Chat API.** Groq client, tools, loop, prompts, guard, `/api/chat`. Check: a `curl` conversation produces a quote and an explanation, and a discount request is refused.

**Phase 3: Home page, ask bar and chat canvas.** Follow `docs/UI_DESIGN.md` sections 2, 4 and 6. Set up design tokens and fonts (Noto Serif, Inter). Build the demo home page (header, hero, headline, footer with the not-affiliated line). Build the **ask bar** under the headline with conversation-starter chips; on the first message the hero collapses and a centred **chat canvas** appears with the ask bar fixed at the bottom, a "New chat" button, and a small floating launcher that appears when the chat is out of view. Add **streaming** replies (see section 6, Streaming). The chips and later quote buttons call the deterministic endpoints, not the LLM. "Talk to a designer" shows a demo note and logs `entry_chip_clicked`. Mobile: the chat opens **inline below the hook** in a card of about 70dvh with its own scroll and the ask bar as its bottom row; it is not full-screen and the page stays scrollable (see UI_DESIGN.md section 4). No old corner widget.

**Phase 4: Quote card and explainer.** QuoteCard (as in UI_DESIGN.md section 5) with total, locked bar, could-change band and reasons; tap a line to open an ItemSheet (includes, not included, why). Hindi share text is Phase 7.

**Phase 5: Budget-fit.** BudgetPanel (stepper, over/within message), "Suggest changes", per-group option choices, "Back to original". Works by chip and by chat ("my budget is 5.5 lakh").

**Phase 6: Save and share.** Neon schema, `/api/share`, share page `/q/[shareId]`, PDF route (pdf-lib + fontkit + bundled Noto Sans so ₹ and Devanagari render; never "Rs" workarounds unless the font fails), WhatsApp `wa.me` link with the summary and the share URL, "Copy link".

**Phase 7: Hindi, events, metrics.** i18n strings, language toggle and Hindi replies, event logging, `/metrics` page.

**Phase 8: Safety checks.** `scripts/chat-eval.ts` runs 25 scripted chats (happy paths, odd budgets, discount asks, Hindi, prompt-injection attempts, nonsense input) and prints pass/fail for: no unsourced numbers, no discount promises, quote consistent with engine. Fix what fails.

**Phase 9: Ship.** README (what it is, sample-data note, how to run, env vars, AI-use disclosure), final deploy, test the public link in a private window, check mobile, check that the app works with the Groq key removed (chips only).

**Phase 10 (optional): Quote comparison.** Paste or type another vendor's quote items; the LLM extracts items into a structure, the engine maps them to our groups and shows differences and what each quote leaves out. Never say one is "cheaper" without showing both inclusion lists.

## 9. Definition of done
- Public URL works with no login, on mobile and desktop.
- Full flow works: chat, quote, explain, budget-fit, PDF, WhatsApp link.
- 25-chat check passes the two guardrail tests.
- README discloses AI use and the sample-data status.
- No secrets in the repo.
