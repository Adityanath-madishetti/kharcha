# Kharcha

Expense app for Indian users. Reads handwritten Indic receipts, knows what you've
already committed, and answers before you spend. Built for the Sarvam AI Year-End
Hackathon, **Dec 25–29, 2026** (build done by Dec 29 night; Dec 30 is not available), track *Resolution 03: Save More Money*.

Full plan: `docs/PLAN.md` · Progress: `docs/PROGRESS.md` · Decisions: `docs/DECISIONS.md` · Postponed by the builder: `docs/SKIPPED-PLANS.md` (only the builder adds to it)

---

## Hard rules

1. **No commits before Dec 25 or after Dec 29.** The organisers scan commit dates
   to verify the build happened inside the window. A commit outside it risks the
   authenticity check.
2. **Commit 3–6 times a day, every day, Dec 25–29.** Spread across the day, never
   one batch at midnight. The streak is scored.
3. **AI features call Sarvam APIs only.** Claude writes the code; the app calls
   Sarvam at runtime. No Anthropic or OpenAI calls in the product.
4. **Keep literal Sarvam model strings in source** — `sarvam-vision-v1`,
   `saaras:v4`, `bulbul:v4-flash`, `sarvam-105b`, `mayura:v1`. The organisers' scanner greps
   for these. Never move them into env vars or config.
5. **Never leave a broken deploy overnight.** A judge may look at any time.
6. **The API key lives in `.env.local`, gitignored, server-side only.** It must
   never reach the browser or a commit.

## Scoring, and what follows from it

- **90%** judge review: working deployed product, UX, usefulness, demo, docs.
- **10%** leaderboard: shipped, products verified, commit streak, social posts, feedback.

So: polish and a working deploy beat extra features. When time is short, cut
scope, not quality.

## Budget

**1,000 credits (₹1,000)** on the Sarvam account — 10× the expected allocation, and
roughly 50× the projected usage (~₹20). Test generously; `mode="advanced"` on Doc
AI (₹2.50/page) needs no rationing. Still avoid Dubbing (₹40/min) and Voice Agents
(₹3/min), which burn credits fast even at this level.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind · shadcn/ui · Supabase (Postgres,
Storage, Auth) · Vercel. Zero cost — Supabase free tier and Vercel Hobby.

## Auth

Supabase owns authentication (Google sign-in + email/password fallback). Google
redirects to the Supabase callback, never to the app. Do not write session or
OAuth code. Ship email/password first so auth never blocks a deploy. The Vercel
URL must be added to Supabase (Site URL, Redirect URLs) after first deploy — see
`docs/PLAN.md` → Day 1. Google JS origins are optional for this redirect flow
(verified Dec 26).

## Sarvam APIs — gotchas that cost hours

Base `https://api.sarvam.ai`, header `api-subscription-key` (**not** `Authorization: Bearer`).
All calls server-side, routed through `lib/sarvam/client.ts`.

**Doc AI** (`sarvam-vision-v1`) — `doc_ai.extract()`
- `schema` is a JSON **string**, not an object.
- `file` is **always a list** of `(name, fileobj, mime)` tuples, even for one file.
- Use `language`, not `language_code` — the latter is silently ignored.
- `output_format: "md"`; `"markdown"` returns 400.
- Extract has **no `content_type`** option — that's Parse. One call covers handwritten,
  printed and screenshots. Proven working Dec 25 (`npm run try:docai`).
- Async: create → poll `get_status` → `get_results`. (Parse uses `get_download_url`;
  extract does not.)
- `job_id` is **positional** in the JS SDK: `getStatus(job.job_id)`.

**Bulbul** (`bulbul:v4-flash`) — TTS
- Omitting `model` silently selects v3, and v4 persona IDs then fail.
- Speaker IDs are the full `name_language_style` form. v3 short names (`shubh`)
  return 400 on v4-flash.
- Verified live 2026-12-24 (roster of 263 personas — do not use IDs from memory):
  - `te-IN`: `kavitha_te_conversation`, `sravani_te_companion`, `srinath_te_customer`,
    `lavanya_te_narration`, `venkat_te_narration`
  - `hi-IN`: `aparna_hi_customer`, `shubh_hi_customer`, `ishita_hi_ads`,
    `ashok_hi_news`, `aditya_hi_conversational`
- **Write TTS input in native script.** Romanised Indic text degrades the voice.
- Response `audios` is an array of base64 strings.
- JS SDK: `textToSpeech.convert({ text, language_code, speaker, model })` —
  the field is `language_code`, not `target_language_code`.

**Translate** (`mayura:v1`) — `client.text.translate()`
- Powers the "Show in English" toggle. `source_language_code: "auto"` works on
  mayura (not on `sarvam-translate:v1`) and handles code-mixed text. Target `en-IN`.
- 1,000-char cap per call. Translate **one name per call**: batching names
  joined by newlines mistranslated them (tested Dec 26, `lib/sarvam/translate.ts`).
- Store originals and English side by side; never overwrite the original script.
  The English name doubles as the price-memory matching key.

**Saaras** (`saaras:v4`) — STT
- 30-second cap per request. Enforce it in the recorder UI with a visible countdown.
- `language_code: "unknown"` auto-detects (verified Dec 27: te, hi, en), and
  `mode: "transcribe"` returns spoken numbers as digits. Built in
  `lib/sarvam/stt.ts`; check with `npm run try:stt`.

**Sarvam 105B** (`sarvam-105b`) — chat
- Note the `/v1` prefix: `POST /v1/chat/completions`. Every other endpoint sits at
  the bare base URL.
- For prose around given figures (Ask), turn reasoning off with
  `reasoning_effort: null`: with "low" the thinking can use the whole
  `max_tokens` and `content` comes back empty (D33).
- **Don't use `response_format: json_schema`.** Tested Dec 26: under a strict schema
  the model skips reasoning and invents data to fill the shape. Describe the JSON
  in the prompt, keep `reasoning_effort: "low"`, parse the first `{...}` of the
  reply and validate every field (`lib/sarvam/chat.ts`, D31).

## Design principles

- **Working slice first, then layer.** Day 1 ends with one thin path working end
  to end on the live URL (photo → Doc AI → items on screen). Every later feature is
  added onto a build that already works. "Works" means deployed, not localhost.
  When time runs short, cut features — never the working core.

- **Mobile-first.** A phone app that happens to be a website. Test on a real phone.
- **Nothing involving money is saved without confirmation.** OCR and speech both
  misread. Every parsed amount gets a confirm-and-correct screen before it saves.
  This is the trust rule; it is never cut.
- **Capture accepts handwritten, printed, mixed and payment screenshots** through
  one Doc AI path. A UPI or bank-SMS screenshot yields merchant + total with no
  line items — that is a valid result, never an error.
- **No invented numbers.** Every figure shown comes from SQL. 105B writes prose
  around figures it was handed, never computes them. A number in prose that the
  SQL didn't produce is a bug.
- **Stay quiet when there's nothing to say.** Analysis never manufactures criticism
  on a good month.
- **Pan-Indian, not Hindi-only.** Telugu is the demo default. Bulbul speaks 11
  languages, 5 South Indian; Saaras hears 22.

## Working agreements

- Use the installed skills in `.claude/skills/` (`doc-ai`, `text-to-speech`, `chat`,
  `supabase`, `supabase-postgres-best-practices`, `vercel-react-best-practices`,
  `web-design-guidelines`) rather than guessing at API shapes.
- Update `docs/PROGRESS.md` at every meaningful milestone, and `docs/DECISIONS.md`
  whenever a choice is made that a future session would otherwise relitigate.
- Keep the `docs/ARCHITECTURE.md` diagrams in sync whenever the architecture
  changes (use the `c4-architecture` and `mermaid-diagrams` skills); move items
  out of its "Planned" section only once they are built.
- `test/` is a standalone API playground (FastAPI, separate venv). Only its Bulbul
  TTS path has actually run; its Doc AI and 105B code is untested. Don't treat it
  as proof those APIs work. Leave it alone; it isn't part of the app.

## Subagent usage and context management

- Proactively delegate context-intensive, independent
  tasks to appropriate subagents.

- Use subagents for extensive codebase exploration,
  documentation research, test investigation and
  independent code reviews.

- Keep delegated tasks focused with clear objectives.

- Ask subagents to return concise, actionable findings
  with relevant file references.

- Handle small edits and tightly coupled implementation
  tasks directly.

- Avoid unnecessary delegation and overlapping file edits.

- Prefer resuming existing subagents for related follow-up
tasks when their retained context is useful. Spawn fresh
subagents for independent tasks and unbiased reviews.
## Feature Testing

- Test features across diverse, realistic, and unexpected scenarios.
- Go beyond the happy path. Explore edge cases, invalid inputs,
  unusual user interactions, and alternative execution paths.
- Actively look for security gaps, data leaks, inconsistent states,
  and incorrect assumptions.
- Fix discovered issues and add regression tests where appropriate.
- Report what was tested, what failed, and what was fixed.