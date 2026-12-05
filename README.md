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
