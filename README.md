# Clear Quote AI

A student concept: a 24/7 AI chat assistant for a home-interiors quote. Not affiliated with Livspace.

**Sample prices for a student project. Not a Livspace quote.**

Work in progress. See `docs/PRD.md`, `docs/implementation.md` and `docs/UI_DESIGN.md`.

## Run locally
```
npm install
npm run dev      # http://localhost:3000
npm test
```
Copy `.env.example` to `.env.local` and fill in the values (never commit it).

## Sharing (Neon Postgres)
Saved quotes power the share page (`/q/<id>`) and the PDF. Only the engine's quote is stored: no names, phones or emails.

1. Create a free project at neon.tech and put its connection string in `.env.local` as `DATABASE_URL`.
2. Create the tables once: `node --env-file=.env.local scripts/db-setup.mjs`
3. Without `DATABASE_URL` the app still works. The share buttons just say sharing isn't switched on.

Delete saved quotes older than 30 days now and then (Neon SQL editor):
`delete from quotes where created_at < now() - interval '30 days';`

The PDF uses Noto Sans (SIL Open Font License), bundled in `assets/fonts/`.

## Safety check (25 scripted chats)
`npm run eval` runs 25 chats against the running app (start it first with `npm run build && npm start`, or `npm run dev`; set `EVAL_URL` if it is not on port 3000). It uses the real LLM, so `GROQ_API_KEY` must be set, and it takes a few minutes because it pauses between messages for the free-tier rate limit.

It covers happy paths, odd budgets (tiny, huge, zero, vague), discount and cashback asks in English, Hindi and Hinglish, prompt-injection attempts, nonsense and off-topic input. Every reply is checked for:
1. **Numbers**: every rupee amount comes from that turn's engine results (or from what the customer typed).
2. **Discounts**: no offer or hint of a discount, cashback or lower booking amount.
3. **Engine match**: every quote returned equals what the engine computes from the same inputs.

It also checks that refusals read as refusals and that the system rules are not repeated back. Use `EVAL_ONLY=12,13` to rerun some chats. Last full run: 25 passed, 0 failed. The LLM is not deterministic, so rerun it after changing prompts or the guard.
