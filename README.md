# Clear Quote AI

A student concept for a case study: an ask-bar assistant on a home-interiors page that gives an all-in sample quote, shows what is locked and what could change, explains every line, fits the quote to a budget, and makes a PDF and a WhatsApp share link. English and Hindi.

**Sample prices for a student project. Not a Livspace quote. Not affiliated with or endorsed by Livspace.**

Docs: `docs/PRD.md` (what and why), `docs/implementation.md` (how), `docs/UI_DESIGN.md` (look and feel).

## The one promise
The assistant never offers a discount, cashback or lower booking amount. Fitting a budget changes scope and materials only. If asked for a discount it says no and offers a budget fit or a human designer.

## How it works
- **Quote engine** (`lib/engine`): plain TypeScript. Rate card x home type x area x city, 18% GST per line, rounded to Rs 500. Every number comes from here.
- **Assistant** (`lib/llm`): a Groq model that calls the engine through tools. It talks and explains; it never calculates.
- **Guard** (`lib/guard`): blocks any rupee amount that did not come from that turn's engine results, and any discount promise. Discount requests are refused without calling the model.
- **Works without the AI**: the quick-reply buttons call the engine directly, so the app still works if the model is down, rate-limited or the key is missing.
- **Share and PDF**: quotes are saved in Neon Postgres (engine output only), served at `/q/<id>` and `/api/pdf/<id>`.
- **Metrics** (`/metrics`): counts only, with random session ids. No names, phones, emails or chat text are stored.

## Run locally
```
npm install
npm run dev      # http://localhost:3000
npm test
```
Copy `.env.example` to `.env.local` and fill in the values (never commit it).

| Variable | What it is | Needed? |
|---|---|---|
| `GROQ_API_KEY` | Free key from console.groq.com | For chat. Without it, buttons still work |
| `GROQ_MODEL` | A Groq model with tool calling, e.g. `openai/gpt-oss-120b` | Optional (has a default) |
| `DATABASE_URL` | Neon connection string | For share, PDF and metrics |
| `NEXT_PUBLIC_APP_URL` | Public site URL, no trailing slash | For correct share links in production |

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Deploy (Vercel hobby plan, free)
1. Push to GitHub, then on vercel.com choose **Add New, Project** and import the repo. The app is at the repo root, so leave Root Directory as it is.
2. Add the four environment variables above (Project Settings, Environment Variables).
3. Deploy. Then set `NEXT_PUBLIC_APP_URL` to the live URL and redeploy once.
4. Create the Neon tables once from your computer: `node --env-file=.env.local scripts/db-setup.mjs`.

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

## Free tier limits
Groq's free tier allows about 8,000 tokens a minute, so a busy moment shows "I'm a bit busy. You can still use the buttons below." and the buttons keep working. The chat route also limits each visitor to 20 messages a minute.

## Privacy
No login and no personal details are collected. Browsers get a random session id. Saved quotes hold only the engine's output.

## AI-use disclosure
- **Built with AI help:** this project was written with Claude Code (Anthropic) as a pair-programmer, working from my own PRD and design documents. I reviewed the plan for each phase and tested the results.
- **AI inside the product:** the chat uses a Groq-hosted language model only to understand the customer and phrase replies. It does not set prices; the quote engine does, and a guard checks every reply.
- **Hindi text** was written with AI help and should be reviewed by a native speaker before any real use.
- **Fonts:** Noto Sans and Noto Serif and Inter (SIL Open Font License). The hero is a plain gradient, so there are no photos to credit.
- **Not real:** prices, terms and rate card are invented sample data.
