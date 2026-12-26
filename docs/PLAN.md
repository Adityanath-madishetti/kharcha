# Kharcha — Sarvam Year-End Hackathon Build Plan

## Context

**Kharcha** is a submission for the Sarvam AI Year-End Hackathon (build window **Dec 25–29, 2026**; final build done by Dec 29 night), entered under **Resolution 03: Save More Money**.

### The problem

Expense trackers fail Indian users twice.

**First, at data entry.** Indian spending leaves a paper trail Western OCR cannot read — a handwritten *parchi* from the sabziwala, a thermal kirana bill in Telugu, a slip mixing Telugu item names with Latin digits and an English "total". So people type expenses manually, and quit within a week.

**Second, and worse: they stop at the ledger.** Every tracker shows you what you already spent. That is a diary, not a savings tool. The money is gone by the time you see the chart.

### What Kharcha does differently

**Budget is the spine.** You set what you can spend this month. One number — *what's left* — drives everything, and every feature exists to protect it:

- **Kharcha knows your life, not just your receipts.** You tell it things in your own words, typed or spoken, in any language: "rent is ₹8,000 on the 5th", "I want to save ₹20,000 for a trip by March", "there's a wedding this month so I'll overspend". It turns each into structured knowledge that changes every answer it gives.
- **Price intelligence** — Kharcha learns what *you* pay for each item across shops. Tomatoes ₹40 at one vendor, ₹28 at another. It flags the overcharge the moment you log the slip and tells you what that gap costs per month.
- **Pre-spend intervention** — you ask *before* buying: "can I afford ₹3,000 headphones this month?" Kharcha answers against your real budget, real commitments, real goals, and real history — and speaks back in your language.

The first two build knowledge; the third spends it. All act before money leaves, which is the only way an app actually saves anyone money.

**Why this matters.** Without the knowledge layer, "what's left" is a lie that corrects itself when rent hits, and every judgment is made blind. With it, "can I afford this?" stops being arithmetic and becomes advice: *"You have ₹4,200 left, but rent is ₹8,000 on the 5th and you're ₹2,000 behind on your March trip. I'd skip it this month."* That is the difference between a calculator and something that feels like it's on your side.

### Why it must be Sarvam

A generic GPT-4 wrapper cannot parse a handwritten Telugu vegetable slip, cannot hear a spoken question in Telugu, and cannot answer in Telugu with correct numeral pronunciation. All four Sarvam products here are load-bearing:

| Product | Job | Why nothing else does it |
|---|---|---|
| **Doc AI** (`sarvam-vision-v1`) | Reads the receipt photo → structured line items | Handles Indian handwriting and Indic scripts; `extract()` returns typed fields directly from the image |
| **Saaras** (`saaras:v4`) | Hears spoken questions, commitments and cash expenses in any Indian language | 22 Indian languages; handles code-mixing natively |
| **Bulbul** (`bulbul:v4-flash`) | Speaks answers in the user's language | 11 languages incl. Telugu, Tamil, Kannada, Malayalam |
| **Sarvam 105B** (4th) | Turns "rent is ₹8,000 on the 5th" into a typed commitment; writes the intervention answer | Indic-native reasoning over mixed-script, code-mixed text |

Item-level data from handwritten Indic slips is what makes per-item price comparison *possible at all*. That's the pitch.

**On using 4 products.** Sarvam does not limit how many you use — the site says "Every project needs at least one Sarvam AI product. Mix a few for more points." Only the *points* cap at 3 (10 each, max 30). The organisers never state which 3 they count if you use more, so **4 is insurance**: if the scanner misses one product for any reason, three still count. The only real cost of a 4th is build time, and 105B is load-bearing here — the knowledge layer cannot work without it. We would build it even if it scored nothing.

Keep literal model strings visible in source (`sarvam-vision-v1`, `saaras:v4`, `bulbul:v4-flash`, `sarvam-105b`) rather than hiding them in config, so the scanner detects all four.

### Language stance

Pan-Indian, not Hindi-only. Bulbul speaks 11 languages, **5 of them South Indian**. **English is always shown; the user adds one extra language (D25).** Telugu is the demo default (the demo account uses it); Hindi next. Bill contents keep their original script.

### Scoring context

- **90%** judge review: working deployed product, UX, usefulness, demo, documentation. Effort goes here.
- **10%** leaderboard: shipped project, verified products (10 pts each, points capped at 3 = 30), 5-day streak, social posts, community feedback.
- Strategy: **all four products integrated by Day 3**, then spend Days 4–5 entirely on the 90%.

### Scheduling note

**Dec 24 is prep only, nothing pushed.** The organisers' scanner checks commits fall inside the window; committing early works against us.

**Deadline correction (Dec 25):** the build must be finished by **Dec 29 night** — Dec 30 is not available. The buffer day is gone. The builder is available near-continuously for the 40 hours from Dec 25 evening, which is used to pull work forward and win back slack.

---

## Decisions already made

| Decision | Choice | Why |
|---|---|---|
| **Platform** | Mobile-first **website**, not a native app | A judge clicks a URL and is using it in two seconds. An APK means security warnings and manual install — unacceptable friction when judges are 90% of the score. Camera works via `<input capture>`; a web manifest makes it installable to home screen. |
| **Spine** | Monthly budget | Turns separate features into one product. Every feature answers "what's left?" |
| **Cut** | Household shared ledger | Can't be demoed solo; dilutes a personal-finance story into a collaboration story. |
| **Cut** | Leak detection as a built feature | Falls out of price intelligence for free; not worth separate build time. |
| **4 products** | Doc AI + Saaras + Bulbul + 105B | Voice in *and* out, in any language. Doc AI's `extract()` removes a separate structuring step for receipts; 105B is load-bearing for the knowledge layer. Points cap at 3, but a 4th is insurance against the scanner missing one. |
| **Prism** | **Dropped** | Was a Day 4 stretch; the Analysis tab now owns that time. Real and cheap (~₹0.0006/call) if a future day frees up, but not planned. |
| **Analysis tab** | Day 4 morning: breakdown, targets, **and a short written note** | The only proactive surface — runs on tab open, no prompt. SQL finds the facts; 105B writes 2–3 sentences naming the driver. Suggested targets and the discussion chat stay **secondary**. |
| **Benchmarks** | User-set targets and own history | **No LLM-invented external figures.** See the benchmarks section. |
| **Auth** | Google sign-in, with email + password as fallback | A judge taps once and is in. Magic link is **rejected**: it sends them out to their inbox mid-evaluation, and a spam filter could cost the whole review. The password fallback is nearly free in Supabase and covers an OAuth failure on demo day, which would otherwise lock everyone out. |
| **Demo mode** | "Try with sample data" — no sign-in at all | The single highest-leverage thing for judging. One tap into a seeded account with real history, so a judge sees the app working in ten seconds. Reuses the Day 4 seed data. |
| **UI approach** | shadcn/ui + Tailwind | User finds frontend design hard; pre-built accessible components mean Day 4 is "arrange good pieces well" not "design from scratch". |
| **Cost** | Zero | Supabase free (no card, 500MB DB, 1GB storage) + Vercel Hobby. Sarvam usage projected under ₹20 of the ₹100 credit. |

---

## What the user actually gets

The test for every feature: *would someone use this in week two?*

| Capability | What it does | Why it isn't a placeholder |
|---|---|---|
| **Set a budget** | One number for the month, optionally split by category. | The spine. Without it every other feature is a read-out. |
| **"What's left"** | The home screen is one big number: remaining budget *after* committed money, days left, safe daily allowance. | This is the product. One glance answers the only question that matters — and it's **true**, not a figure that collapses when rent hits. |
| **"Kharcha should know…"** | One input, typed **or** spoken, in **any** of the 22 Saaras languages. The LLM reads it and proposes a typed card: a **commitment** (rent ₹8,000 on the 5th), a **goal** (₹20,000 by March), or **context** ("wedding this month", "trying to eat out less"). You confirm or edit. | The feature that makes every other answer intelligent. One input, one confirm pattern, three kinds of output — far less UI than three screens, and it demos as a single sentence becoming structured data. |
| **Commitments** | Fixed outgoings subtracted from "what's left" before you see it. Shows what's still to come this month. | Turns the home number from optimistic fiction into the truth. |
| **Goals** | Progress toward a target by a date, with what you need to set aside per week. | Gives the budget a purpose. "Spending this puts you ₹2,000 behind" lands differently from "you have ₹4,200 left." |
| **Context** | Free-text notes in your own words, fed into every judgment. | Soft knowledge that can't be computed. This is where the LLM genuinely earns its place, and where voice input stops being decorative. |
| **Snap a slip** | Camera/upload → Doc AI `extract()` → typed line items. Handwritten, printed (including faded thermal) and mixed all go through the same `extract()` call — it has no `content_type` option (that belongs to Parse). | Removes the step that kills every other tracker. Printed is the everyday case; handwritten Telugu is the differentiator nothing else handles. |
| **Upload a payment screenshot** | A UPI confirmation (GPay/PhonePe/Paytm), a Swiggy/Zomato order summary, or a bank debit SMS → same endpoint, same confirm screen. | Most Indian spending is now UPI and leaves no paper at all — but it leaves a screenshot. Costs nothing extra to support. **UPI and bank-SMS screenshots give merchant + total but no line items**, so they feed the budget and ledger but not price memory; the schema must treat "total only" as a valid result, not a failure. Food-delivery summaries do carry line items. |
| **Show in English** | A toggle on the confirm screen (and on any saved receipt) that switches item names and shop name to English via Sarvam Translate. **Both versions are stored** — the original script is never overwritten. | Many people read Telugu or Hindi fine but still prefer English for lists and numbers. Costs fractions of a paisa. It also gives every item an English name, which becomes the key price memory uses to match "టమాటా", "tamatar" and "tomato". |
| **Confirm & correct** | Parsed items in an editable table before saving; one tap to fix a misread amount. | OCR is never perfect. An app that silently saves wrong numbers is worse than useless. **This single screen is what makes it trustworthy.** |
| **Price memory** | Per-item price history across shops, with your median. Flags "₹40 — you usually pay ₹28 here" at log time. | Only possible because Doc AI gives item-level data from handwritten Indic slips. Gets smarter with use. |
| **Cheaper basket** | "Your usual basket costs ₹340/month more at this shop." | Turns price memory into a decision. |
| **Analysis tab** *(primary)* | Opening the tab **runs the analysis** — no prompt needed. Two parts: (a) the **breakdown** — where money went by category and item, this month vs last, progress against each target; (b) **where you could cut** — a short written note, 2–3 sentences, naming the real driver: *"Groceries are ₹1,200 over target. Most of the increase is tomatoes and oil, and you paid ₹340 more for tomatoes than your usual shop charges."* | The only proactive surface in the app. Everything else waits to be asked. The breakdown alone would just restate what the user can see; **naming the driver is what makes it useful.** |
| **Targets** *(primary)* | "Keep groceries under ₹5,000" — spoken or typed through the same knowledge input, as a 4th `kind`. Shown as "₹6,200 against your ₹5,000 target". | Gives the breakdown something honest to compare against, at almost no build cost since it reuses the knowledge pipeline. |
| **Ask before buying** | Type or hold-to-talk in any language. Answer accounts for budget, commitments, goals, targets and context — spoken back in your language. | Acts *before* money leaves. The demo's hero moment. |
| **Speak an expense** | "ఆటో కి నలభై రూపాయలు" / "auto forty rupees" → logged. Any language. | Most Indian cash spending leaves no paper at all. Closes the capture gap. |
| **Type an expense** | Amount, category, merchant, date. An equal third button beside photo and voice. | Sometimes you just know it was ₹40 and typing is fastest. **Also the safety net**: voice is first on the Day 3 cut list, and without this the app would have no way to log cash spending at all. A judge with no receipt can still use the app. |
| **Edit any expense** | Change or delete anything already logged, whatever way it got there. | Wrong amounts are inevitable with OCR and voice. An app you can't correct is an app you stop trusting. |
| **Sample receipts** | 3–4 bundled real slips, one-click load. | A judge with no Indian receipt can see it work in 10 seconds. A scoring feature, not a nicety. |
| **Demo mode** | "Try with sample data" on the landing page — straight into a seeded account, no sign-up. | Removes every barrier between a judge and the working app. Most hackathon entries make you register first; a good share of evaluators won't. |

### "Where you could cut" — keep it light

The division of labour, and the thing to get right:

- **SQL finds the facts.** `lib/analysis.ts` computes which category moved most, which line items drove it, and where price memory shows the user overpaid. The *findings* are data, not opinion.
- **105B writes two or three sentences about those findings.** Nothing more. It is handed a small typed object and told to name the driver plainly in the user's language.

Hard constraints, because this is where it could go wrong:

1. **Never state a number the SQL didn't produce.** Every figure comes from the findings object. Spot-check against the raw expense list.
2. **Cap it.** 2–3 sentences, one observation. If there are several, show the biggest. A wall of advice gets skipped.
3. **Stay quiet when there's nothing to say.** On a month within every target, show the breakdown and a single line saying so. **Never manufacture criticism** — that was the point of the no-judgement instinct, and it still holds.
4. **No moralising.** Name the driver and the amount. No praise, no scolding, no life advice.

### Secondary — build only if there is room

Not part of the committed plan. Attempt only once everything above is done and polished; drop without regret.

| Feature | What it adds | Why it's secondary |
|---|---|---|
| **Suggested starting targets** | Where the user has set no target, propose one from their budget split, labelled as a suggestion. | Helps a fresh account only. A real user can set a target in one sentence. |
| **Discuss the analysis** | Chat on the Analysis tab, seeded with the breakdown. | The most open-ended surface in the app, so the easiest to sink a day into. Genuinely good if it lands, but not what the submission rests on. |

### Benchmarks: no invented numbers

The Analysis tab compares spending against a baseline. **That baseline is never fabricated external data.** Two honest sources in the committed plan:

1. **A target the user set** — "keep groceries under ₹5,000", entered through the same knowledge input. Shown as *"₹6,200 against your ₹5,000 target."*
2. **The user's own history** — *"₹4,200 on groceries vs your ₹3,100 average"*, and item-level: *"tomatoes cost ₹340 more this month."*

(Suggested starting targets are secondary — see above.)

**Explicitly rejected:** asking 105B for "typical household spending in Hyderabad". The model has no grounded source for this and will produce confident, invented figures. A judge who knows Indian grocery prices may spot it, and that would undermine trust in everything else on screen. If a real published dataset turns up before Dec 28, revisit; otherwise the three sources above are the whole story.

**Explicitly out of scope** (protects the timeline): bank/SMS sync, multi-currency, recurring expenses, data export, social sharing, offline mode, household/multi-user, LLM-invented external benchmarks.

---

## Architecture

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind + shadcn/ui, on Vercel. Supabase for Postgres, file storage, and auth (Google + email/password).

All Sarvam calls run in **server-side route handlers** — `SARVAM_API_KEY` never reaches the browser.

```
Phone browser
  │
  ├─ camera → POST /api/receipts/parse
  │             ├→ Supabase Storage (image)
  │             ├→ Doc AI extract()  (schema → typed line items, direct from image)
  │             ├→ Sarvam Translate  (item + shop names → English, stored alongside)
  │             └→ price check vs history → flag overcharges
  │                    ↓  confirm & correct screen  ↓
  │                  Supabase Postgres
  │
  ├─ mic/text → POST /api/knowledge
  │               ├→ Saaras (any language → text)   [if spoken]
  │               ├→ 105B (json_schema → commitment | goal | context)
  │               └→ confirm card → Supabase
  │
  ├─ mic/text → POST /api/ask
  │               ├→ Saaras (any language → text)   [if spoken]
  │               ├→ budget + commitments + goals + context + price history
  │               ├→ 105B (the judgment, in the user's language)
  │               └→ Bulbul (answer → audio)
  │
  └─ GET /api/budget → "what's left" = budget − spent − upcoming commitments − goal set-aside
```

### Key files

| Path | Purpose |
|---|---|
| `lib/sarvam/client.ts` | Shared wrapper: base `https://api.sarvam.ai`, `api-subscription-key` header, typed errors, retry/backoff. All Sarvam calls route through here. |
| `lib/sarvam/docai.ts` | `extractReceipt(file)` — `extract()` with schema, poll, `get_results`. |
| `lib/sarvam/translate.ts` | `toEnglish(names[])` — Sarvam Translate (`mayura:v1`, source `auto` → `en-IN`). Batches a receipt's names in one call. |
| `lib/sarvam/stt.ts` | `transcribe(audio, lang)` — Saaras. |
| `lib/sarvam/tts.ts` | `speak(text, lang)` — Bulbul; language→persona map; base64 decode. |
| `lib/languages.ts` | The 11 Bulbul languages, native-script labels (తెలుగు, தமிழ், ಕನ್ನಡ…). Single source of truth. |
| `lib/sarvam/chat.ts` | `parseKnowledge(text)` — 105B with `response_format: json_schema` → typed commitment/goal/context. `answerQuestion(ctx)` — the intervention answer. |
| `lib/pricing.ts` | Price history, median per item/shop, overcharge detection, basket comparison. **Plain SQL + arithmetic, no AI.** |
| `lib/budget.ts` | The one true "what's left": budget − spent − upcoming commitments − goal set-aside. Every screen reads this. |
| `lib/analysis.ts` | **Plain SQL**: category totals, month-over-month deltas, biggest movers, item-level price drift, target breaches. Returns a typed `Findings` object. **All numbers originate here.** |
| `app/api/receipts/parse/route.ts` | Upload → Doc AI → price flags → draft items (unsaved). |
| `app/api/ask/route.ts` | Text or audio → Saaras (if spoken) → budget + knowledge + price context → 105B answer → Bulbul audio. |
| `app/api/budget/route.ts` | Set/read budget; compute remaining. |
| `app/api/knowledge/route.ts` | Text or audio in → Saaras (if audio) → 105B → proposed typed card. Confirm saves it. |
| `app/(app)/page.tsx` | Home: the "what's left" number, upcoming commitments, goal progress. |
| `app/(app)/capture/page.tsx` | Three equal entry paths — **photo (receipt or payment screenshot), voice, type** — sharing one confirm-and-correct table. Manual entry lands straight in it with blank fields; photo and voice land in it pre-filled. |
| `app/(app)/ask/page.tsx` | Type or hold-to-talk, spoken answer. |
| `app/(app)/knowledge/page.tsx` | "Kharcha should know…" input + the list of what it knows, editable. |
| `app/api/analysis/route.ts` | Runs `lib/analysis.ts` on tab open, then passes the `Findings` to 105B for a 2–3 sentence note. Figures never come from the model. |
| `app/(app)/analysis/page.tsx` | Analysis on open: category breakdown, month-over-month, target progress, and the short written note. |
| `app/(app)/prices/page.tsx` | Price memory per item/shop. **Cut if Day 4 runs short** — price flags still appear inline at capture. |
| `supabase/schema.sql` | Tables + RLS. |
| `samples/` | Bundled demo receipts. |

### Data model

```sql
profiles     (id uuid PK → auth.users, preferred_language text default 'te-IN', created_at)
budgets      (id uuid PK, user_id, month date, amount numeric, created_at)

-- the knowledge layer: one table, three kinds
knowledge    (id uuid PK, user_id,
              kind text,              -- 'commitment' | 'goal' | 'context' | 'target'
                                      -- target: category + cap, e.g. groceries ≤ ₹5,000/month
              category text,          -- target only: which category it caps (null otherwise)
              is_suggested boolean default false,  -- target only: proposed by Kharcha, not yet accepted
              raw_text text,          -- what the user actually said, in their language
              label text,             -- 'Rent', 'March trip'
              amount numeric,         -- commitment amount / goal target (null for context)
              due_day int,            -- commitment: day of month (null otherwise)
              target_date date,       -- goal deadline (null otherwise)
              active boolean default true,
              source text,            -- 'voice' | 'text'
              created_at)
receipts     (id uuid PK, user_id, image_path, merchant, merchant_en text, receipt_date, total numeric,
              source text,            -- 'photo' | 'voice' | 'manual'
              created_at)
line_items   (id uuid PK, receipt_id, description, description_en text, normalized_name text,
              amount numeric, quantity text, unit_price numeric,
              category text, is_corrected boolean default false)
```

`normalized_name` is what makes price memory work — "tomato", "టమాటా", "tamatar" must collapse to one key. **Derive it from `description_en`** (the Sarvam Translate output, lower-cased and trimmed), plus the user's own corrections; if it proves unreliable, fall back to exact-match within a merchant (narrower but honest). **Row-level security on every table.**

---

## Sarvam integration — verified specifics

Confirmed from installed skills (`.claude/skills/`) and `docs.sarvam.ai`. Base `https://api.sarvam.ai`, header `api-subscription-key` — **not** `Authorization: Bearer`.

**Doc AI** — `client.doc_ai.extract()` (SDK) / `POST /doc-ai/v1/job/extract`
- `model: "sarvam-vision-v1"`; `schema` is a **JSON string**, not an object (`JSON.stringify`).
- `language: "indic"` for Indic slips (note: `language`, **not** `language_code` — the latter is silently ignored).
- `file` is **always an array**, even for one document. In JS a bare stream fails with `TypeError: request.file is not iterable`.
- **`job_id` is positional in JS**: `getStatus(job.job_id)`, not `getStatus({job_id})`.
- Async: create → poll `get_status` until `completed`/`partially_completed`/`failed`/`rejected` → `get_results`.
- `mode: "basic"` (₹1/page) default; `"advanced"` (₹2.50/page) is the fallback if handwriting parses badly.
- Doc AI params are snake_case on the wire even in JS.

**Saaras** — `POST /speech-to-text`
- `model: "saaras:v4"`, `language_code: "te-IN"` (or `"unknown"` to auto-detect).
- **30-second cap per request.** Fine for both our uses (a spoken question, a cash expense) — enforce it in the recorder UI.

**Bulbul** — `POST /text-to-speech`
- `model: "bulbul:v4-flash"` — **omitting `model` silently selects v3**, and then v4 persona IDs fail.
- Persona IDs are `voice_language_style`, e.g. `kavitha_te_conversation` (Telugu), `aparna_hi_customer` (Hindi). **v3 short names (`shubh`, `priya`) return 400 on v4-flash.**
- **The roster changed in Oct 2026** — do not hardcode from memory. An unknown speaker returns 400 *with the live list*, so verification is one bad request away. Confirm Telugu + Hindi IDs on Dec 24.
- `ml-IN`/`od-IN` have no dedicated personas but work when `language_code` is set.
- `text` max 2,500 chars. Response `audios` is an array of **base64 strings**.

**Sarvam Translate** — `client.text.translate()` / `POST /translate`
- `model: "mayura:v1"` — supports `source_language_code: "auto"` and code-mixed input, which is what slips are. Target `en-IN`. Max 1,000 chars per call, so one call covers a receipt's item names joined by newlines.
- `sarvam-translate:v1` covers all 22 languages but is formal-only and has no auto-detect — the fallback for languages mayura lacks.
- A 5th product. Points still cap at 3; this is insurance, and it earns its place by feeding price memory.

**Sarvam 105B** — `POST /v1/chat/completions`
- `model: "sarvam-105b"`. Supports tool calling, streaming, and `response_format: {type: "json_schema", ...}` for strict structured output — that last one is what makes knowledge parsing reliable.
- `reasoning_effort`: `"low"` for knowledge parsing (cheap, deterministic), `"medium"` for the intervention answer.
- Note the `/v1` prefix — unlike every other endpoint here, which sit at the bare base URL.

**Cost projection:** Doc AI ₹1/page (`advanced` ₹2.50), Saaras ₹0.49/min, Bulbul ₹2/1K chars, 105B ₹10/1M input tokens. 200 test receipts + heavy voice testing lands under ₹20. **The account holds 1,000 credits**, so testing needs no rationing and `mode: "advanced"` can be used freely. **Avoid Dubbing (₹40/min) and Voice Agents entirely.**

**Scanner note:** the organisers scan the repo for product names in code. `lib/sarvam/` carries `sarvam-vision-v1`, `saaras:v4`, `bulbul:v4-flash` and `sarvam-105b` as literal strings. Do not hide these in env vars.

---

## Day-by-day execution

Target 3–6 commits daily, spread across the day. Never one batch at midnight.

### Dec 24 (today) — prep, nothing pushed
- **Register on Luma** (`luma.com/b6qvpfh5`) — the leaderboard won't verify you until your registered email is on it. Do this first.
- Join Discord.
- Generate the API key at indus.sarvam.ai; test with one `curl`. A dead key on the 25th costs half a day.
- **Build a test set of ~10–13 samples, each testing one thing that could break.** Highest-value prep; cannot be done from a desk tomorrow. **Write the true total on each** — ground truth is what lets extraction be measured rather than eyeballed.
  - **Handwritten (5–6)** — the risk and the differentiator:
    1. **The code-mixed hero** — Telugu item names, **Latin digits**, English "Total", "kg". The demo's opening shot.
    2. Telugu item names, Latin digits.
    3. Mixed scripts on one slip — some items in Telugu, some in English.
    4. Devanagari item names, Latin digits.
    5. Messy and cramped, the way a busy shopkeeper writes.
    6. No table structure — a running list, items and prices jumbled.
  - **Printed (3–4)** — the everyday case: a thermal kirana bill, a restaurant receipt, **a faded thermal slip** that's lived in a pocket, a long bill that wraps.
  - **Mixed (1–2)** — a printed bill with a handwritten total or correction scrawled on it.
  - **Screenshots (2–3)** — a UPI payment confirmation, a Swiggy/Zomato order summary, a bank debit SMS.
  - Across the set: quantities in several forms (`2kg`, `1/2 kg`, `250g`, `1 dozen`), rate × qty lines, `₹` / `Rs.` / `/-` / none, one struck-out correction, one ambiguous digit, varied pens, two crumpled and flattened. Shoot handheld at a slight angle in normal light, not flat-scanned.
  - **Telugu digits (౦–౯) dropped** — nobody writes them on a shop slip, so testing them tests a case that doesn't occur.
  - ChatGPT may draft the *text* of slips, but **write them by hand** — AI-rendered "handwriting" is clean typeset text and would leave the real risk untested.
- Confirm Bulbul persona IDs for `te-IN` and `hi-IN` against the live API.
- Create Supabase and Vercel accounts, and the Google Cloud project + OAuth client — fiddly and not code, so doing it today keeps Day 1 for building.
- **Write no code. Create no repo.**

### Day 1 — Dec 25: skeleton + receipts parsing
- Init repo, push public. Next.js + TS + Tailwind + shadcn/ui.
- Supabase project, `schema.sql`, RLS. **Auth: Google sign-in + email/password fallback.** Budget ~1 hour; redirect URIs must cover both the production domain and Vercel preview URLs, which is where this usually goes wrong. **Ship email/password first** so auth is never blocking, then add Google.
- `lib/sarvam/client.ts` + `docai.ts`; `/api/receipts/parse`.
- Camera input → extracted items rendered raw. Ugly is fine.
- **Deploy to Vercel. Live URL exists today.** Submit repo + link on the leaderboard form.
- **Wire the production URL into auth** — the one step that can't happen before the URL exists:
  1. Supabase → Authentication → URL Configuration → **Site URL** = the Vercel URL.
  2. Supabase → **Redirect URLs** allowlist — add the production URL and `http://localhost:3000/**`. Supabase silently falls back to the Site URL for anything not listed, which looks like a baffling bug.
  3. Google → Clients → **Authorised JavaScript origins** — optional for us. Supabase's guide lists it, but our redirect flow never runs Google's JavaScript on our page; verified on Dec 26 that sign-in works on production without it.

  Skip this and Google sign-in works locally but breaks in production. The Supabase callback itself is already registered with Google and doesn't change.
- → Products: **1**. Deployed: **yes**.

### Day 2 — Dec 26: budget spine + the core loop
- Budget set/read; the **"what's left"** home screen.
- **Confirm-and-correct screen** — the editable table. This is the day it becomes trustworthy rather than a parse demo. Give it real care.
- **Manual entry + edit/delete**, reusing that same table with blank fields. ~1 hour, no Sarvam call. **Build it today, not Day 3** — it's the safety net if voice gets cut, and the app must never be unusable for cash spending.
- Save to Supabase; expense list.
- `lib/pricing.ts`: price history, per-item median, overcharge flag at log time.
- **Design applied (D24)**: the "Festive khata" direction from the design canvas — theme tokens, sign-in, home, add flow, reading and error screens, confirm-and-correct, saved bill, all spending.
- **Show in English** toggle on the confirm screen: `lib/sarvam/translate.ts`, store `description_en` / `merchant_en`, derive `normalized_name` from it.
- Error handling for blurry, rotated, non-receipt images — judges will upload garbage.
- → Still 1 product integrated, but the app becomes *useful* today. **If this finishes early, pull the knowledge input forward from Day 3** — Day 3 is the overloaded one.

### Day 3 — Dec 27: the knowledge layer + voice in and out
The heaviest day. Two things land together because they share a pipeline.

- `lib/sarvam/stt.ts` (Saaras) + `lib/sarvam/tts.ts` (Bulbul) + `lib/sarvam/chat.ts` (105B).
- **`/api/knowledge`** — one input, typed or spoken, any language → 105B structures it → confirm card → saved. Build this *first*; `/api/ask` reuses its whole pipeline.
- **`lib/budget.ts`** — "what's left" now subtracts upcoming commitments and goal set-aside. The home number becomes true.
- **`/api/ask`** — question (typed or spoken) → answer that cites budget, commitments, goals and context → spoken reply.
- Speak-an-expense path (no receipt).
- **Language picker** (D25) — English is always shown; the user picks one optional extra language (Telugu, Hindi, Tamil, Kannada, Malayalam to start), shown in its own script beside English. Fixed UI strings translated once by script via Sarvam Translate (`mayura:v1`) and committed. Ask answers are written and spoken in the chosen language. Input accepts all 22 Saaras languages. Verify Telugu audio yourself.
- **First social post**: 20s recording of one spoken sentence becoming a structured commitment, then an intervention answer citing it. Tag @SarvamAI and @SarvamForDevs.
- → **4 products integrated** (Doc AI, Saaras, Bulbul, 105B). Points cap at 30 regardless; the 4th is insurance against the scanner missing one. Two build days remain (Dec 28–29).

**If Day 3 runs long**, cut in this order: (1) speak-an-expense — **safe to cut, because manual entry shipped on Day 2**, (2) free-text *context* (keep commitments + goals), (3) the spoken reply, falling back to text. Do **not** cut the confirm card — unconfirmed LLM-parsed money is the one thing that would make the app untrustworthy.

### Day 4 — Dec 28: Analysis tab (AM) + polish (PM)
Split day. **Polish is the 90% — if the morning overruns, the Analysis tab gets cut down, not the afternoon.**

**Morning — Analysis tab:**
- `lib/analysis.ts` — category totals, month-over-month deltas, biggest movers, target progress. **Plain SQL; all figures originate here.**
- `/api/analysis` + the tab — runs on open, no prompt. Breakdown, target progress, and the 2–3 sentence "where you could cut" note from 105B.
- `target` as a 4th knowledge `kind` (reuses the existing confirm-card pipeline).
- Reuse existing shadcn components throughout. **No new design language.**
- **Stop here.** Suggested targets and the discussion chat are secondary. Only return to them on Day 5 if everything else is genuinely done.

**Afternoon — polish (do not let this get squeezed):**
- Design pass: empty states, real progress during Doc AI's seconds-long job (never a dead spinner), one-handed mobile layout, error copy a human wrote.
- Knowledge list screen — what Kharcha knows, editable, deletable.
- Landing page stating the problem in one sentence.
- Bundle `samples/` with one-click load, **and seed the demo account with 2–3 months of receipts, commitments, a goal and a target** so analysis and price flags both have something to say on camera.
- **Demo mode** — "Try with sample data" on the landing page signs the visitor into that seeded account with no sign-up. Reset it to a known state on entry so the twentieth judge sees what the first did.
- Web manifest + icons → installable to home screen.
- Second social post. Submit the Tally feedback form (community points).

**Dropped to make room:** the Prism stretch, and the standalone price-memory screen (flags still show inline at capture).

**If the morning overruns**, drop the written note and ship the breakdown alone — still complete and honest. The note is one prompt over an existing object, so it should not be what overruns.

### Day 5 — Dec 29: documentation + demo + submit — **final day, build done by night**
- **README**: the problem, what it does, the four products and *why each is load-bearing*, architecture diagram, setup, live link, screenshots.
- **90-second demo**, built as one continuous story rather than a feature tour:
  - **(0–25s)** The crumpled code-mixed Telugu parchi → clean categorised items, price flag firing: "₹40 — you usually pay ₹28 here."
  - **(25–45s)** Speak one sentence in Telugu: *"rent is ₹8,000 on the 5th."* Watch it become a typed commitment card. The "what's left" number on the home screen **drops** — that visible correction is the moment the app stops being a calculator.
  - **(45–75s)** Ask in Telugu: *"can I afford ₹3,000 headphones?"* Spoken answer citing the budget, the rent, and the March goal. Then switch the picker to Hindi and replay to prove it isn't one-language.
  - **(75–90s)** Home screen: what's left, upcoming commitments, goal progress.
  - Subtitle all Indic audio in English so non-Telugu judges follow it.
- Third social post. **Submit by Dec 29 evening** — there is no Dec 30.

### No buffer day
Dec 30 is not available. Slack comes from pulling work forward during the builder's 40-hour availability (Dec 25 evening onward): if tonight and Dec 26 go well, start Day 3's knowledge layer on Dec 26.

---

## Verification

**Per-integration, as built:**
- **Doc AI** — every sample through `/api/receipts/parse`, scored against the true total written on it. The code-mixed Telugu hero is the bar. If handwriting parses badly, try `mode: "advanced"` before concluding anything. **Screenshots**: a UPI or bank-SMS image returning merchant + total with no line items is a *pass*, and must land in the confirm screen cleanly rather than as an error. The faded thermal slip tells us whether printed receipts are as safe as assumed.
- **Saaras** — record Telugu, Hindi and English questions on a real phone mic (not a desktop mic in a quiet room); confirm transcription is usable and the 30s cap is enforced in the UI.
- **Bulbul** — play `te-IN, hi-IN, ta-IN, kn-IN, en-IN`; confirm correct persona per language and that ₹ amounts are pronounced as numbers. **Verify Telugu carefully yourself — it's the demo language.** A wrong-language fallback must fail loudly, never silently fall back to Hindi.
- **Pricing** — log the same item at two shops at different prices; confirm the flag fires with the right median and doesn't fire on a first-ever purchase.
- **Knowledge parsing** — feed at least 10 phrasings across Telugu, Hindi and English, including sloppy ones ("8000 rent 5th", "ఈ నెల పెళ్లి ఉంది", "save 20k by march"). Confirm each lands as the right `kind` with the right fields, and that a genuinely ambiguous input is surfaced for correction rather than silently guessed. **Never save an unconfirmed card.**
- **Analysis numbers** — cross-check category totals and deltas against the raw expense list by hand. **Then read the written note and confirm every figure in it appears in the `Findings` object.** A number in the prose that the SQL didn't produce is a bug, not a wording issue.
- **Analysis on a good month** — seed a month inside every target and confirm the tab shows the breakdown plus one quiet line, rather than manufacturing criticism. Equally important as the overspending case.
- **Targets** — confirm a spoken "keep groceries under ₹5,000" lands as `kind: 'target'` with the right category, and that progress against it is correct at month boundaries.
- **Budget maths** — `lib/budget.ts` is the single source of truth. Verify by hand: budget ₹30,000, spent ₹12,000, rent ₹8,000 upcoming, goal needing ₹2,000 this month → what's left = ₹8,000. Assert this in a test; every screen must agree.

**End-to-end, nightly from Day 2:**
1. Sign in with Google **and** with email/password; both reach the same app. From Day 4, "Try with sample data" lands in a populated account with no sign-up.
2. Set a budget → home screen shows the right remaining figure.
3. Photograph the handwritten slip → items appear within ~30s.
4. Correct one amount → save → ledger and remaining budget both update.
5. Type an expense by hand → appears in the ledger and moves the budget. Edit it, delete it.
6. Log the same item cheaper elsewhere → overcharge flag fires next time.
7. *(from Day 3)* Speak "rent is ₹8,000 on the 5th" → confirm the card → **the home number drops by ₹8,000**.
8. *(from Day 3)* Ask a spending question by voice → spoken answer matches the real numbers **and cites the commitment**.
9. Sign out, back in → data persists.
10. **Run the whole flow on a phone browser** — this is a phone app that happens to be a website.

**Deploy gate, every night before stopping:** open production in a private window and complete steps 2–4. If it fails, fix it before sleeping. Never leave a broken deploy overnight — a judge may look at any time.

**Auth and demo mode (Day 4, then nightly):** Google sign-in works from the production domain, not just localhost. Demo mode opens in a private window with no account. Its data resets on entry, so repeated visits look identical. A demo-mode visitor cannot see or alter a real user's data — check the RLS policies, not just the UI.

**Pre-submission (Dec 29):** fresh-account run-through; README steps followed literally on a clean clone; leaderboard shows repo, streak, and the products verified (expect at least 3; 4 if the scanner catches all).

---

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Doc AI misreads handwritten slips | The confirm-and-correct screen makes this a UX feature, not a failure. Test real slips on Day 1 — if handwriting accuracy is poor, try `mode: "advanced"`; if still poor, the demo leads with the printed Telugu bill and handwriting becomes the stretch case. **Decide this Day 1, not Day 5.** |
| Item-name normalisation is unreliable | Price memory depends on "tomato"/"టమాటా"/"tamatar" collapsing. **Largely solved by the English toggle**: every item gets a Sarvam Translate English name on save, used as the key, plus user corrections. Fall back to exact-match within a merchant. Narrower but honest beats wrong. |
| **No buffer day** | Deadline is Dec 29 night. Nightly deploy gate is non-negotiable; pull work forward while the builder is available; cut-orders on Days 3 and 4 apply without hesitation. |
| Price memory has nothing to say in the demo | It needs history. Seed the demo account from `samples/` so flags fire on camera. Do this Day 4, not during recording. |
| Saaras 30s cap | Enforce in the recorder UI with a visible countdown. Both our uses are short by nature. |
| **Voice fails in a noisy room** (market, live demo) | Manual entry is an equal third path, shipped Day 2. Every voice surface falls back to typing — the app is never blocked on a microphone working. |
| Bulbul persona 400s / roster drift | IDs confirmed live on Dec 24. An unknown speaker 400s *with the valid list*, so recovery is fast. Fail loudly with the language named. |
| 105B writes the answer in the wrong language | Pin output language in the system prompt. Verify Telugu yourself on Day 3 — the one language you can personally check. |
| **Google OAuth redirect URIs misconfigured** | The usual Day 1 time sink: Vercel gives you a production domain *and* a preview domain per deploy, and both need registering. Mitigated by shipping email/password first so auth is never blocking, and by creating the Google Cloud project on Dec 24. |
| **A judge can't or won't sign in** | Demo mode removes the barrier entirely. Even if both auth paths broke, the app would still be fully explorable. |
| **Demo account drifts as judges use it** | Reset to a known state on entry. Otherwise the twentieth judge sees the nineteenth's test receipts and wonders what they're looking at. |
| Frontend design time (user's self-identified weak spot) | shadcn/ui means composing good components, not designing from scratch. Day 4 is reserved entirely for this. |
| **Day 3 is overloaded** | Knowledge layer + voice in + voice out in one day is the plan's biggest risk. Mitigated by building `/api/knowledge` first (it's the harder half and `/api/ask` reuses its pipeline), and by the explicit cut-order above. If Day 2 finishes early, pull the knowledge input forward. |
| 105B mis-parses a commitment (wrong amount or date) | **The confirm card is non-negotiable** — nothing involving money is saved on the LLM's say-so alone. Show the raw text next to the parsed fields so the user can see what it understood. This is the same trust principle as confirm-and-correct for receipts. |
| Knowledge feature sprawls | One input, one confirm pattern, one table with three `kind` values. No separate screens per kind. If it starts growing sub-features, stop. |
| Context (free text) proves vague or unconvincing | It's the first of the three to cut (see Day 3 cut-order). Commitments and goals carry the feature alone if needed. |
| **105B invents a number in the analysis note** | All figures computed in `lib/analysis.ts` and handed to the model as a typed `Findings` object; it is told to cite only what it's given. Verify every number in the prose appears in that object. A hallucinated total in front of a judge is worse than no note at all. |
| **The note turns preachy or generic** | Hard cap of 2–3 sentences, one observation, no moralising. On a month within target it stays quiet rather than inventing something to flag. If it reads like a lecture in testing, cut it — the breakdown stands alone. |
| **Analysis has nothing to say on a fresh account** | Demo account seeded with 2–3 months of receipts on Day 4. For a real new user, layer (a) still works from day one (it just shows this month), and layer (b) stays quiet until there's history — which is honest. |
| Day 4 morning eats the polish afternoon | Much reduced now the judgement layer and chat are secondary. If the morning is still running at midday, ship the category breakdown alone and move on. Polish is the 90%; a rough-looking app costs more than a thin analysis tab. |
| Scope creep | The out-of-scope list is binding. Days 4–5 add no core APIs beyond the Analysis tab. Prism is dropped. |
| Supabase free-tier pause | Triggers after 7 days idle; the window is 5 days with daily use. Not a risk. |
