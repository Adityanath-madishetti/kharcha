# Kharcha: technical notes

How Kharcha is built and how to run it yourself. What the app does is in the [README](../README.md).

## Stack

Next.js 16 (App Router) with React 19 and TypeScript, Tailwind CSS 4 with shadcn/ui, Supabase (Postgres, Auth and row-level security), and Vercel. All AI runs on Sarvam through the `sarvamai` SDK, called only from the server.

## How it fits together

The phone talks only to the Next.js server. The server reads and writes the user's rows in Supabase and calls Sarvam. The Sarvam API key never reaches the browser.

Diagrams (C4 context, containers and the main flows) are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Sarvam in the code

Calls go through the shared client in `lib/sarvam/client.ts`, except web search, which calls the Managed Agents API directly from `lib/sarvam/web.ts`. Model names are written literally in each file.

| File | Product | Model | Used for |
|---|---|---|---|
| `lib/sarvam/docai.ts` | Sarvam Vision / Document AI | `sarvam-vision-v1` | Reading bills, slips, payment screenshots and monthly vendor cards |
| `lib/sarvam/vendor.ts` | Sarvam 105B | `sarvam-105b` | Understanding the vendor arrangement ("1 litre a day, away 10 to 14") |
| `lib/sarvam/dictate.ts` | Sarvam Dictate | `dictate-v1` | "Say it": a spoken expense becomes a draft bill |
| `lib/sarvam/stt.ts` | Saaras | `saaras:v4` | Speech to text on Ask, Knows you, Plan and the bill check |
| `lib/sarvam/tts.ts` | Bulbul | `bulbul:v4-flash` | Reading answers aloud |
| `lib/sarvam/translate.ts` | Mayura | `mayura:v1` | "Show in English" and the matching key for price memory |
| `lib/sarvam/transliterate.ts` | Transliterate | | "tamata" finds టమాటా in search |
| `lib/sarvam/chat.ts` | Sarvam 105B | `sarvam-105b` | Turning a sentence into Knows-you cards |
| `lib/sarvam/ask.ts`, `analysis.ts`, `price.ts` | Sarvam 105B | `sarvam-105b` | Wording Ask and Analysis answers, reading a price from a question |
| `lib/sarvam/planner.ts` | Sarvam 105B on Token Factory | `sarvam-105b` | The Plan chat and its tools (`chat.completionsV2`) |
| `lib/sarvam/prism.ts` | Sarvam Prism | `sarvam-prism` | Judging which habits are wants rather than needs |
| `lib/sarvam/web.ts` | Sarvam Managed Agents web search | `sarvam-105b` | Looking things up on the web for the Plan chat |

## Why the numbers can be trusted

- **Figures come from code.** Budgets, totals, forecasts and verdicts are worked out in plain TypeScript (`lib/budget.ts`, `lib/analysis.ts`, `lib/rehearse.ts`, `lib/pricing.ts`). Sarvam 105B is handed those figures and only writes words around them.
- **Numbers in the AI's words are checked.** A sentence containing a number the code didn't produce is removed before the user sees it.
- **Nothing involving money is saved without confirmation.** Every scan, voice entry, Knows-you card and plan is shown first and saved only on a tap.

## Safety on the public site

- Row-level security on every table: each account reads and writes only its own rows. Sample-data guests are Supabase anonymous users, each with a private copy that is deleted when they tap Leave.
- Daily limits per account (scans, voice, chat messages, web searches and so on) and an app-wide daily spending ceiling, enforced atomically in the database by `use_quota()` in `supabase/schema.sql`.
- Uploads are checked by their actual bytes, not their extension, and PDF page counts are capped (`lib/file-check.ts`).
- Security headers (no framing, no MIME sniffing, camera and microphone for this site only) in `next.config.ts`.

## Run it yourself

You need Node.js 20 or later, a Supabase project and a Sarvam API key.

1. `npm install`
2. Create `.env.local` with these three variables:
   - `SARVAM_API_KEY`: server-side only, never prefixed with `NEXT_PUBLIC_`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Run `supabase/schema.sql` in the Supabase SQL editor. It creates the tables, row-level security policies and the usage-limit function.
4. In Supabase Auth, turn on email sign-in. Turn on anonymous sign-ins if you want the "Try with sample data" button. Google sign-in is optional.
5. `npm run dev`, then open http://localhost:3000.

Checks:

- `npm test` runs the Vitest unit tests (budget maths, forecasts, price memory, analysis, number checks, upload checks).
- `npm run lint` and `npx tsc --noEmit`.
- `npm run try:docai`, `try:stt`, `try:ask`, `try:analysis`, `try:say` and the other `try:*` scripts call the live Sarvam APIs with sample inputs. They spend a few paise each.

## Where things are

- `app/`: pages (one folder per tab, plus `help`, `login`, `check`, `spending`) and API routes under `app/api/`
- `components/kharcha/`: the app's UI components
- `lib/`: plain logic (budget, analysis, forecast, pricing, knowledge, dates) and `lib/sarvam/` for every AI call
- `supabase/schema.sql`: the whole database
- `tests/`: unit tests
- `scripts/`: live API checks and the demo seed

## Further reading

- [ARCHITECTURE.md](ARCHITECTURE.md): diagrams
- [DECISIONS.md](DECISIONS.md): every design decision and why it was made
- [PROGRESS.md](PROGRESS.md): the day-by-day build log, Dec 25 to 29
