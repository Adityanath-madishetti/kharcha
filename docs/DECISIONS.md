# Decisions

Significant choices and the reasoning behind them, so a future session doesn't
relitigate settled questions. Newest last.

---

### D1 — Build a mobile-first website, not a native app
**Dec 24.** A judge clicks a URL and is using the app in two seconds. An APK means
security warnings and manual install, which is unacceptable friction when judges
are 90% of the score. Camera works through `<input capture>`; a web manifest makes
it installable to the home screen. Also: the builder hasn't shipped a native app,
and 5 days is no time to learn a toolchain.

### D2 — Budget is the spine
**Dec 24.** The first plan was a capture tool with a ledger — it ended where the
user's problem began, and read as generic. Everything now serves one number:
*what's left this month*. Price intelligence makes the budget last longer;
pre-spend intervention protects it. Both act before money leaves, which is the
only way an app actually saves anyone money.

### D3 — Knowledge layer: the app knows your life, not just your receipts
**Dec 24.** Without it, "what's left" is a lie that corrects itself when rent hits,
and every judgment is made blind. The user tells Kharcha things in their own words
— typed or spoken, any language — and 105B turns each into a typed card they
confirm: `commitment`, `goal`, `target`, or `context`. One table, four kinds, one
input, one confirm pattern. Far less UI than four screens.

### D4 — Four Sarvam products, not three
**Dec 24.** The leaderboard caps *points* at 3 (10 each), but Sarvam doesn't limit
how many you use, and the organisers never say which three they count. So a fourth
is insurance: if the scanner misses one, three still count. 105B is load-bearing
for the knowledge layer regardless — we'd build it even if it scored nothing.

### D5 — Doc AI `extract()`, not `parse()` + LLM
**Dec 24.** `extract()` returns schema-typed fields straight from the image,
removing a whole parse-to-markdown-then-structure step. Chosen from the docs and
the `doc-ai` skill; **not yet run against the live API** (the bench has the code
but was never exercised).

### D6 — Telugu primary, but pan-Indian throughout
**Dec 24.** Early drafts were Hindi-heavy by accident. Bulbul speaks 11 languages,
5 of them South Indian (Telugu, Tamil, Kannada, Malayalam, English); Saaras hears
22. All are first-class in the UI. Telugu is the demo default because it's the
builder's language — meaning output can actually be verified rather than assumed.

### D7 — Household shared ledger: cut
**Dec 24.** Can't be demoed solo, and it dilutes a personal-finance story into a
collaboration story.

### D8 — Manual typed entry as an equal third path
**Dec 24.** The plan had photo and voice only. Voice is first on the Day 3 cut
list, voice fails in a noisy room, and a judge with no receipt had no way in at
all. Manual entry is the same confirm table with blank fields — about an hour, no
Sarvam call. **Built Day 2, deliberately before voice exists**, so the app is
never unusable for cash spending.

### D9 — No invented benchmarks
**Dec 24.** Considered asking 105B for "typical household spending in Hyderabad".
**Rejected**: the model has no grounded source and would produce confident,
invented figures. A judge who knows Indian grocery prices may spot it, and that
would undermine trust in everything else on screen. Baselines are the user's own
targets and their own history. Revisit only if a real published dataset turns up.

### D10 — Analysis tab: SQL finds the facts, 105B writes 2–3 sentences
**Dec 24.** Went back and forth. Settled: `lib/analysis.ts` computes every figure;
105B is handed a typed `Findings` object and writes a short note naming the driver
("most of the increase is tomatoes and oil"). Constraints: never state a number the
SQL didn't produce; cap at 2–3 sentences; stay quiet on a month within target;
no moralising. A breakdown alone restates what the user can already see — naming
the driver is what makes it useful.

### D11 — Prism dropped
**Dec 24.** Real and very cheap (~₹0.0006/call, calibrated confidence), but the
Analysis tab now owns that Day 4 time. Price comparison is plain arithmetic, so
Prism added little there. Revisit only if a day frees up.

### D12 — Google sign-in with email/password fallback; magic link rejected
**Dec 24.** Magic link sends a judge out to their inbox mid-evaluation, and a spam
filter could cost the whole review. Google is one tap. The password fallback is
nearly free in Supabase and covers an OAuth failure on demo day, which would
otherwise lock everyone out. **Ship the password path first**, then add Google, so
a redirect-URI misconfiguration can never block Day 1's deploy.

### D13 — Demo mode: "Try with sample data", no sign-in
**Dec 24.** The highest-leverage thing for judging. One tap into a seeded account
with 2–3 months of history, so a judge sees the app working in ten seconds. Most
entries make you register first and a good share of evaluators won't. It also
means that even if both auth paths broke, the app stays explorable. Reset the
account on entry so the twentieth judge sees what the first did.

### D14 — Memory files written Dec 24, committed Dec 25
**Dec 24.** `CLAUDE.md` and `docs/` exist on disk now so planning isn't lost, but
the repo stays uninitialised until Dec 25. Committing before the window risks the
organisers' authenticity scan. These files become the first commit of Day 1.

### D15 — Supabase owns authentication; the app on Vercel does not
**Dec 24.** Next.js is full-stack, so the app's backend (receipts, budget,
analysis, every Sarvam call) runs on Vercel. But the *auth* backend is Supabase's:
Google redirects to `https://<ref>.supabase.co/auth/v1/callback`, Supabase
verifies the token, creates the user and issues the session, then sends the user
back to the Vercel app. We write no session tables, password hashing or OAuth
exchange — undifferentiated work nobody judges. The Vercel URL is wired into
Supabase (Site URL + Redirect URLs) and Google (JS origins) on Day 1, because the
URL only exists after first deploy.

### D16 — Printed, handwritten and mixed receipts are all first-class
**Dec 24.** Handwritten Telugu is the differentiator and the risk, which is why
planning leaned on it — but most real receipts are printed, and Google/AWS
already read printed text well. Supporting only handwriting would leave the
everyday case unproven; supporting only print would leave no reason to need
Sarvam. One `extract()` call covers both (extract has no `content_type` option — corrected Dec 25). A faded thermal slip is
in the test set because that's where printed OCR genuinely fails.

### D17 — Payment screenshots as a capture source
**Dec 24.** The builder's idea. Most Indian spending is UPI and leaves no paper,
but it leaves a screenshot. Doc AI takes PNG/JPEG, so UPI confirmations,
Swiggy/Zomato summaries and bank-SMS screenshots go through the same endpoint and
confirm screen at no extra cost. UPI and SMS screenshots carry merchant + total
but **no line items** — the extraction schema treats that as a valid result, and
those entries feed the budget and ledger but not price memory.

### D18 — Latin digits only; Telugu numerals dropped from testing
**Dec 24.** The builder's correction. Nobody writes ౦–౯ on a shop slip, so testing
them tests a case that doesn't occur. Slips use Telugu or Devanagari item names
with Latin digits, which is what shopkeepers actually write.

### D19 — AI may draft slip text, but samples are written by hand
**Dec 24.** ChatGPT can supply realistic item names and prices, but AI-rendered
"handwriting" is clean typeset text that Doc AI would read trivially — giving a
false pass while leaving the real risk untested. So the text can be generated;
the paper must be handwritten. Generated Telugu and prices get checked by the
builder (who reads Telugu), and totals are recomputed by hand, since models sum
columns unreliably.

### D20 — Deadline is Dec 29 night; no buffer day
**Dec 25.** The builder confirmed Dec 30 is not available — the build must be done
by Dec 29 night. The plan's Dec 30 buffer is gone. Recovered by the builder's
~40 hours of availability from Dec 25 evening: work is pulled forward (Day 3's
knowledge layer starts Dec 26 if Days 1–2 land early). Commits stop at Dec 29.

### D21 — "Show in English" via Sarvam Translate, storing both versions
**Dec 25.** The builder's request: people who read Telugu or Hindi often still
prefer English for lists. A toggle on the confirm screen translates item and shop
names with Sarvam Translate (`mayura:v1`, source `auto`, since slips are
code-mixed). Originals are never overwritten — `description` and
`description_en` sit side by side. Chosen over 105B because it is the dedicated,
cheaper API and adds a 5th product as scanner insurance. Side benefit that settled
it: the English name becomes `normalized_name`, which largely solves the
"టమాటా / tamatar / tomato" matching risk price memory depended on.

### D22 — Next.js `cacheComponents` turned off
**Dec 25.** The scaffold enabled it. Under it, any page reading the session cookie
must stream behind `<Suspense>`, and route files can't declare `runtime`. Every
page in Kharcha is per-user, so the static-shell benefit is nil and the cost is
real. Plain dynamic rendering instead. Revisit only if a public landing page needs it.

### D23 — Scanning requires sign-in
**Dec 25.** Builder's decision. Each Doc AI call spends credits, and saving needs
an account anyway. Judges get in through Google sign-in or, from Day 4, demo mode.

### D24 — Visual direction C, "Festive khata"
**Dec 26.** Two directions were mocked (A: khata ledger, B: signboard); the builder
developed a third in the design canvas — plum `#9E1B4F` header band with a
marigold toran and scalloped edge, cream `#FFF6E9` page, marigold `#FFC21A`
offset shadows under hard-bordered cards, Baloo 2 type — and drew every screen in
it. Chosen because it reads as Indian household finance at a glance without
looking templated. All tokens live in `app/globals.css`, so tweaks are one line.
Baloo Tammudu 2 (the family's Telugu cut) replaces Noto Sans Telugu so mixed
lines match. Missing screens are designed in the canvas first, then built.

### D25 — Interface language: English always, plus one optional extra
**Dec 26.** The builder's request, replacing "Telugu primary". A new user sees
English only; they may pick one extra language (Telugu, Hindi, Tamil, Kannada,
Malayalam to start), shown beside English wherever the design pairs them. Fixed
UI strings are translated once by a script using Sarvam Translate (`mayura:v1`)
and committed, so there is no runtime call. Bill contents keep their original
script. The demo account is set to Telugu. `profiles.preferred_language` will
default to null (English only) instead of `te-IN`.

### D26 — Categories per item, assigned by Sarvam
**Dec 26.** Builder accepted the default. Doc AI's schema gets a fixed category
per line item, so a supermarket bill with groceries and soap counts each
correctly; a saved bill shows its main category. **Built Dec 26:** a nullable
`receipts.category` column (builder approved the live change) holds the bill's
main category — the item category with the most spend, else the user's pick for
total-only entries, else "other". Check constraints on both tables pin the 12
keys. Spend by category splits each bill by its items and gives any remainder
(tax, an unread line) to the main category, so the bars always sum to "Spent".

### D27 — Goals show the monthly set-aside, not a saved balance
**Dec 26.** Builder accepted the default. Showing "₹14,000 saved" would need a way
to log money put aside, which isn't planned. Goals show "setting aside ₹2,000 a
month" instead. "Things it has noticed" stays, built later from price memory.

### D28 — English names are editable, and stored beside the originals
**Dec 26.** Builder's point: a translation can be wrong, so it must be fixable.
With "Show in English" on, the name boxes edit only the English; the original
script is never touched. Editing an original clears that row's English, and it
is re-translated on the next switch or on Save, so a stale translation is never
stored. On Save, any missing English is filled automatically (a translate
failure doesn't block saving). Names already in plain English skip the call.
The English name, lower-cased, becomes `normalized_name` for price memory.

### D29 — Vercel functions run in Mumbai (bom1), next to Supabase
**Dec 26.** Builder reported that tapping Khata from another tab was slow or
needed a second tap. Measured: the functions ran in Vercel's default iad1 (US
East) while Supabase is in ap-south-1 (Mumbai), so every dynamic page crossed
the ocean twice, about 1.3 s a tap with no feedback. Fixed with
`vercel.json` `"regions": ["bom1"]` (Hobby allows one region, any one), plus
`loading.tsx` skeletons for home, all spending and a bill, so a tap answers at
once. The current tab is no longer a link. Supabase calls time out after 10 s,
and `app/error.tsx` offers a retry. Don't move the region back without moving
Supabase too.

### D30 — Price memory is arithmetic, with conservative thresholds
**Dec 26.** Builder agreed the defaults. A flag needs at least 2 past
purchases of the same item, a price at least 15% higher per unit, and at least
₹5 more on the line; otherwise nothing is said. Prices are compared per unit
(kg, litre, piece, packet, or a bare count); a line with no quantity is only
compared with no-quantity lines at the same shop. "Usual" is the median at the
shop holding at least half the purchases, else across all shops. Items match on
the English name (Sarvam Translate), lower-cased, with a plain plural folded,
so "టమాటా", "टमाटर", "Tomatoes" and "Tomato" are one item. Synonyms (brinjal /
eggplant) don't match yet; the user can correct the English name. A missed
match means a missed flag, never a wrong one.


### D31 — Knows you: 105B proposes, the user confirms, arithmetic decides
**Dec 26.** Built while the builder was away (standing permission to proceed).
- **Plain JSON with reasoning, not `json_schema`.** Under a strict
  `response_format: json_schema`, `sarvam-105b` skipped reasoning and filled the
  card array with invented facts ("Rent ₹15,000", "Vacation fund ₹50,000" for a
  note about eating out), then padded with whitespace to `max_tokens`. With
  `reasoning_effort: "low"`, no `response_format`, and the shape described in the
  prompt, it got 16/16 test notes right (Telugu, Hindi, code-mixed, several
  facts in one note, "by March" as next March, a bare "pay 3000" asked back),
  in 1–5 s. The reply is parsed defensively and every field re-checked.
- **One table, four kinds** (payment, goal, spending cap, keep in mind), one
  input, one confirm card. Labels are short English (D25); `raw_text` keeps what
  the user wrote.
- **Payments**: monthly (on a day, or any day) or once (on a date). They count
  against left to spend until marked paid this month. In the month a monthly
  payment is added, a day already gone by is taken as paid before Kharcha knew,
  so it starts next month. "Mark paid" offers "add it to my khata" (creates a
  bill, left to spend holds; never twice in a month) or "already in my khata".
  "Not paid yet" also removes a bill Kharcha added for it this month, so the
  money isn't counted twice; bills the user added are never touched.
- **Goals**: amount spread evenly from the month added to the goal month,
  rounded up; counted each month in that range (D27). No date: listed, nothing
  set aside, the card asks for one.
- **Spending caps** are shown against this month's category spend on the Knows
  tab; Analysis will use them later.

### D32 — Voice notes become text the user can fix before anything reads them
**Dec 27.**
- **Saaras `saaras:v4`, `language_code: "unknown"`, `mode: "transcribe"`.**
  Auto-detect means no language picker is needed to speak: tested live with
  Bulbul-made clips, Telugu, Hindi and English were each detected correctly,
  and spoken numbers came back as digits ("ఎనిమిది వేలు" → 8000, "बीस हज़ार" →
  20,000), in under 0.3 s.
- **The transcript goes into the note box, not straight to 105B.** The user sees
  what Saaras heard, can fix a misheard amount, and taps Tell Kharcha. One extra
  tap, but a wrong number never reaches the confirm card unseen, and it shows
  the user that their speech was understood. A second recording appends.
- **30-second cap enforced in the browser** (Saaras REST limit): a countdown and
  draining bar, auto-stop at 0. `/api/speech` also refuses files over 3 MB,
  non-audio types, non-multipart bodies and cross-origin posts.
- **No mic, mic denied, or no MediaRecorder:** the button hides or explains, and
  typing always works.
- One shared recorder (`voice-button.tsx`) and one endpoint (`/api/speech`) for
  every voice surface: Knows you now, Say it and Ask next.

### D33 — Ask: arithmetic decides, 105B only words it, numbers are checked
**Dec 27.**
- **The price comes from the question by pattern, not the model** (`askAmount`:
  ₹3,000, 3k, 20 వేలు, 2 हज़ार, 1.5 lakh, Indic digits; ordinals like "the 5th"
  skipped). The **last** figure written as money wins, else the last plain
  figure of 10 or more: questions name the thing last ("I have ₹10,000 left,
  can I buy a ₹500 shirt?" → 500), and a claimed balance can't hijack it.
  Latin multipliers need a word end, so Hinglish "2000 ka" isn't ×1000. No
  price → ask for one.
- **The verdict is arithmetic** (`askFacts`): left after the purchase below 0 →
  not this month; per-day allowance after falls below half of now → yes but
  tight; otherwise yes. "Left" is the same left to spend as home (payments still
  due and goal set-asides already out).
- **105B is handed a fact sheet with the verdict already decided** and writes
  2–3 sentences in the question's language (Saaras's detected language, else the
  script, else English). **Reasoning off** for this call: with reasoning "low"
  the hidden thinking used the whole token budget and the reply came back empty;
  off, answers arrive in 0.2–0.4 s and read well in English, Telugu, Hindi and
  Tamil. Unlike the note reader (D31), nothing here needs working out.
- **`checkAnswer` enforces "no invented numbers"**: every number in the reply must
  be one of the facts (amount, left, left after, shortfall, per day, days left,
  payment amounts and days, goal amounts). Otherwise, or on any failure, the
  plain English `plainAnswer` from the same facts is shown, read in the English
  voice, and the card drops "Sarvam 105B wrote the words". If the Knows-you
  read fails, Ask refuses (503) rather than answer without payments and goals.
- **Bulbul reads the answer** in the question's language with a voice per
  language from the live roster; separate `/api/speak` call so the text shows
  first. Odia has no voice: shown, not spoken. Autoplay is tried; the Hear it
  button always works.
- The card shows the figures themselves (price, left → after, per day → after,
  what's already taken out), so the user never has to trust the prose.

### D34 — Ask's price: 105B proposes with a quote, code confirms, the user can correct
**Dec 27.** Replaces the regex-only price of D33 after the regex misread
Hinglish ("2000 ka" → ×1000) and couldn't read number words at all.
- **Two readers.** `askAmount` (patterns) and Sarvam 105B (`lib/sarvam/price.ts`),
  which must return `{amount, quote}`: the exact words it read the price from,
  or `{amount: null}` when there's no price or it isn't sure. Plain JSON with
  few-shot examples, reasoning off, temperature 0, 3 s limit, run alongside the
  database reads so it adds no wait (~0.15 s measured).
- **Code confirms, never trusts** (`checkReading`, `lib/price.ts`): the quote must
  be in the question (after evening out digits' script, commas, case, spaces,
  zero-width joiners); a quote with digits must give the same amount through
  `askAmount`; a quote in words only (no Indic number-word parser exists) must
  contain a scale word and fall in its range (thousand: 1,000–99,999, etc.).
  So the model can only choose among figures the user wrote.
- **Combining** (`resolvePrice`): agree → use it. Disagree → the model's checked
  figure (it reads meaning: "shoes for 2500 if I have 10000"), with "Meant
  ₹10,000?" one tap away. Only the model (words) → use it, flagged. Model fails
  the check → patterns, flagged. Model timed out → patterns, as before. Neither
  → no price; an unconfirmed model figure is only offered ("Did you mean ₹50?").
- **The user always has the last word**: the price on the card is a button that
  opens an input; a typed or picked price re-asks with `amount` (checked
  like the card's input: digits, commas, ₹, two decimals) and the card says
  "Using the price you chose". No price found → "What does it cost?" inline.
- Researched first (quote-grounding as in Anthropic's guidance and Google's
  LangExtract; abstain option; human correction). Rejected: `json_schema`
  (D31), voting across samples (little gain), npm number-word packages (no
  Indic). Live: 24/24 tricky questions (`npm run try:price`), 217 tests.


### D35 — Analysis: one finding at a time, worked out by code, worded by 105B
**Dec 28.** Replaces the placeholder tab. Researched first (what good expense
apps analyse, and what holds up on little data); the rules that came out of it:
- **Compare like with like.** This month from the 1st to today against last
  month from the 1st to the same day (clamped: 31 Mar compares with 28 Feb),
  never a part month against a whole one.
- **Pace means day-to-day spending.** Rent, bills and bills added by Mark paid
  (`raw->>from_knowledge`) are left out of the pace and of "what moved"; they
  are lumps, not habits. Run-out day = today + left ÷ (flexible spend per day).
  How much of the shortfall would eat this month's goal saving is shown too.
- **Every card has a data floor** and stays hidden below it: pace from day 7
  with 5 entries (else "too early"); cap pass-day from day 10 with 3 entries,
  never for rent, bills, education or health; "what moved" needs 10 entries
  last month, a rise of ₹200 and 20%, and 3 itemised bills in each period
  before naming items; "paid more than usual" reuses price memory's flag
  (2 past buys, 15%, ₹5) and shows from ₹100 total. A "Still learning" line
  says which card is waiting for what.
- **Price vs quantity.** An item's rise splits into price (p_now − p_before) ×
  q_now and quantity (the exact remainder), only when every line in both
  periods has a quantity in one unit; otherwise no split is claimed.
- **One note, one finding.** Budget trouble (over, or running out) always leads
  and names the category that moved most. Otherwise the finding with the most
  rupees at stake: a cap, overpaying, or what moved.
- **105B words, never computes** (`lib/sarvam/analysis.ts`): handed the finding
  as plain lines; every number in the reply must appear in them, else the
  template sentence (`plainNote`). Reasoning off, 0.2–0.4 s. No advice, except
  "buy it at the shop where you usually pay less" when the facts name that shop
  (unprompted tips like "order from places with lower fees" appeared in
  testing and were cut). A month with nothing to flag gets a fixed calm line
  and no model call: never manufactured criticism.
- **Fast page.** Figures render on the server; the note is fetched after
  (`POST /api/analysis/note`, which re-reads the data itself; the browser sends
  only a language).
- **The small ones:** a small habit spend (a line of at most ₹150, 4+ times
  this month, ₹150+ in all, in dining, entertainment, shopping or other; not
  needs like vegetables or transport), shown as count × usual price, and as a
  share of this month's goal saving. "=" only when every one cost the same.
- **Price creep:** an item's price per unit, per month (median, so one odd
  bill isn't a trend), at least 3 buys over 45 days, bought lately, up 15% or
  more from the first month to the latest.
- **Month switch:** last month is shown as finished (analysed on its last
  day, no forecast, nothing counted as still to pay).
- Cut: weekday patterns (needs months of data), pie charts, external
  benchmarks, "one big bill" (the design left it out), and "saves ₹X a month"
  on the overpaid card (it would be an extrapolation, not a figure from bills).
- **Design:** the Analysis frames in the design artifact (busy, good, early,
  Telugu note), built in `app/analysis/page.tsx`.
- **Demo seed** (`lib/demo-seed.ts`): three months relative to today,
  deterministic, written so every card has something true to say; applied as
  the signed-in user (`lib/demo-apply.ts`, RLS), `npm run seed:demo`.

### D36 — Demo mode is a private guest copy, not one shared account
**Dec 28.** D13 planned one seeded account that resets on entry. That breaks as
soon as two judges are in at once: one's reset wipes the other's work, and a
shared password would sit in the code. Instead "Try with sample data" signs the
visitor in as a Supabase **anonymous user** (a real account with no email or
password; turned on in the dashboard) and copies the demo seed into it.
- Each guest gets their own copy with fresh ids (`withFreshIds`), so any number
  can be seeded on one day; RLS ("own rows") keeps guests apart from each other
  and from real users. All policies use `auth.uid()`, none use `auth.role()`,
  which anonymous users would pass.
- The button shows only when `/auth/v1/settings` reports anonymous sign-ins on
  (`lib/demo-mode.ts`, cached a minute), so turning the setting off hides it.
- Guests see a "You're exploring sample data" strip on Home and "Guest" in the
  menu. Leaving deletes their copy, then signs out.
- Not built: turning a guest into a real account, auto-deleting guests who
  never leave, and CAPTCHA (it would put a puzzle in front of every judge;
  Supabase's per-IP limit on anonymous sign-ins stands in). Guests can scan
  and ask, which spends Sarvam credits, as any new account can.

### D37 — Fixes from an outside review of the demo
**Dec 28.** A ChatGPT agent used the live demo and reported problems; each was
checked against the code before acting.
- **Ask checks caps.** The purchase gets a category (Sarvam's price reader
  names it, else keywords; the user can change it on the card) and the cap for
  that category is checked: "affordable, but ₹141 past your Eating out limit".
- **Repeated prices.** "₹120 a day for 4 days" is ₹120 × 4, read by pattern
  from the user's words; "a day" with no count is offered as a choice, never
  assumed. Counts ("4 days") are no longer taken for prices.
- **Notes keep specifics** ("Swiggy only once a week"), Ask sees the user's
  own words, and a note reaches only answers about the same kind of spending.
- **The answer writer gets less.** Payments and goal saving go to 105B only for
  "Not this month": with them in every answer it folded them into what was
  left ("₹522, of which ₹4,000 is kept aside"). A reply saying "you
  mentioned" with no note given is refused; a refused reply gets one retry.
- **Analysis names the shop behind a rise** (8 Swiggy orders against 4 at the
  same price) and the fees in that category; a finished month that ended
  inside the budget with day-to-day spending down stays quiet.
- Rejected from the review: the ₹100 "replacement meal" in its simulation (an
  invented figure), praise cards, and the large new ideas (cart inspector,
  milk-bill reconciliation, bill splitting, regret check-ins) for time.

### D38 — "Say it" runs on Sarvam Dictate; spending rules dropped
**Dec 28.** Spoken expenses ("రైతు బజార్‌లో టమాటాలు 2 కిలోలు 80…") go to Sarvam
Dictate (`dictate-v1`, `POST /v2/dictate`) with `output_rules`, which hears the
clip and writes it as a JSON bill in one call (0.6–1.5 s live). This replaces
the planned Saaras → 105B chain: one call instead of two, and Dictate writes
spoken numbers as digits in its finished text.
- **No invented numbers.** `lib/spoken.ts` keeps an amount only if that figure
  appears in what Dictate heard; anything else is dropped and left blank. The
  total is a said total, else the sum of the lines worked out in code (the
  model is told never to add up), else blank.
- **Same trust rule as a scan.** The draft opens on the confirm screen with a
  "You said “…”" card; nothing saves until the user presses Save. Saved with
  `source = 'voice'`, `source_type = 'spoken'`.
- The user's 30 most-used shop names go in Dictate's `vocabulary`, so
  "Ratnadeep" comes back as they write it.
- `language_code: "auto"` (Dictate rejects Saaras's `"unknown"`). Saaras stays
  for Knows you and Ask, where the text goes back into a box to edit.
- **Spending rules (a rules table and checker) were dropped** after an honest
  review: mostly counting code that overlapped caps, and it needed a
  migration. The time goes to Say it, a vendor monthly-bill check, and Ask
  noticing habits from history.

### D39 — Monthly bill check (milk, newspaper, water cans)
**Dec 28.** Indian households pay a milkman or paper vendor from a monthly
card, and the usual dispute is days billed while away. `/check` compares the
card with the arrangement, date by date. No migration.
- **Doc AI reads the card** with its own extract schema (`extractMonthly`,
  advanced mode): each date's mark, rate, quantity and amount written, old
  balance. Tested on two self-made cards: every box right on a full card; on
  a card with crossed-out and blank days it skipped them correctly, but read
  one blank box as "1" in 2 of 3 runs. So every read date is shown in an
  editable grid: the confirm-and-correct rule applies to the card too.
- **The arrangement comes from the user**: boxes, or a sentence (typed or via
  Saaras) that Sarvam 105B turns into the boxes. Reasoning is off for this
  call: with "low", some sentences reasoned past 5,000 tokens and returned
  nothing; off, six test sentences in te/hi/en were right in 0.2–1.5 s. The
  rate and away dates are kept only if the user's words contain them.
- **All sums in `lib/vendor.ts`**: expected = each date's quantity from the
  arrangement (weekday exceptions, away ranges) × rate, the card's boxes
  added up, its own multiplication, and which dates differ. No verdict is
  shown until the user has said how the delivery works.
- Adding the bill goes through the normal confirm form (`source_type
  monthly_card`); the last arrangement is remembered per user on the device.

### D40 — Ask notices habits from the user's own bills
**Dec 28.** "This would be your 3rd Swiggy purchase in 7 days. You usually
have about 1 a week." Counted in `lib/habits.ts` from the last ten weeks of
bills (shop named in the question, else the category), shown on the card and
handed to 105B as a fact. Quiet unless clearly more often than usual (at least
the 2nd, more than one above and 1.5× the weekly norm, three weeks of history).
The price reader now also names the shop in English letters, so a Telugu
question matches English shop names.

### D41 — Search finds Telugu and Hindi names typed in English letters
**Dec 28.** Typing "tamata" in All spending now also finds టమాటా: a search in
English letters goes to Sarvam Transliterate (`POST /transliterate`, en-IN →
the scripts the user's bills are written in, at most three), and the results
widen the match ("Also finding టమాటా"). Live: tamata → టమాటా, ullipaya →
ఉల్లిపాయ, pyaz → प्याज़, ~0.6 s each. Debounced and cached per word; skipped when
the bills use no Indian script. The English names from Translate still match
as before ("tomato" finds Tomatoes); transliteration covers how people
actually spell the Telugu word in English.

### D42 — The bill check is a front-door option, with a sample card
**Dec 28.** Linked only from the bottom of Add, the monthly bill check was
effectively hidden: the builder looked for it and didn't find it. It now has a
"Monthly bill" tile on Home beside Say it and Type it, a card on Add straight after Type it, and
an explanation at the top of `/check` (what it is for, what the vendor's card
is, what gets checked). "Try with a sample card" fetches a card made for the
demo (`public/demo/milk-card.png`, served without sign-in) and a matching
arrangement sentence, and runs both through the same Doc AI and 105B calls a
real card uses, so a judge without a milk card sees the real feature, not a
canned result. The card is self-made; no stranger's bill is used.

### D43 — Language picker: English plus one of ten, labels by 105B, answers in both
**Dec 28.** Builds D25, widened from five languages to ten at the builder's
request ("I want to be versatile"): Hindi, Bengali, Marathi, Telugu, Tamil,
Gujarati, Kannada, Malayalam, Odia, Punjabi. That is the set Sarvam covers end
to end (read, hear, translate, write, speak); Saaras still hears 22 whatever is
picked. Odia has no Bulbul voice, so Odia answers are shown and the English one
is spoken.
- **Stored in a cookie** (`kharcha-lang`, one year, httpOnly), not
  `profiles.preferred_language`: works before sign-in and for guests, needs no
  migration, and server pages read it without a query. Per device, not per
  account. Guest mode starts in Telugu unless the device already chose.
- **Labels are translated once, offline, by Sarvam 105B** (`npm run i18n`,
  `lib/i18n/ui.json`, committed), not by Translate as D25 planned. Tried first:
  `mayura:v1` in modern-colloquial kept most labels in English ("Budget",
  "Monthly bill"), and without context misread short ones ("Left to spend" →
  "leaving to spend"). 105B gets each label with a note on where it appears,
  and code checks every result (right script, no Latin words, figures kept);
  a failing label shows English alone. Three hand fixes live in the script.
- **Shown as English with the translation under it** (`<T>` in
  `components/kharcha/lang.tsx`); a test fails if a `<T>` label is missing.
- **Ask and the Analysis note are written in both** languages from the same
  facts, two 105B calls in parallel, each checked as before. For Ask the second
  language is the question's own when it isn't English, else the picked one.
- **A sound opening is kept** (`soundOpening` in `lib/ask.ts`): when 105B's
  last sentence adds a figure it made up ("₹619 a day", "₹50 on chai"), the
  sentences before it are kept if they pass every check, instead of falling
  back to the plain English answer. Odia had lost its answer 4 runs in 6; live
  after the change, 30 of 30 runs across the ten languages kept theirs.
- Entry points are never buried: a globe chip in the Home header and on the
  sign-in screen, plus the profile menu.


### D44 — Plan: rehearse the month, with a tool-calling planner

**Dec 28.** The builder felt the app was a row of small features with nothing
tying them together, and that every tracker (ours included, on Analysis) only
looks backwards. The Plan tab looks forward: it lays out the coming month day
by day *before* it happens, from the user's own bills, and the user changes
that future by talking to it.
- **The rehearsal is plain code** (`lib/rehearse.ts`, pure, tested): fixed
  payments on their dates from Knows you; habits (a shop seen 3+ times across
  2+ weeks in the last 90 days) placed on the weekdays they usually fall, at
  their median bill; everyday spending not explained by a habit spread evenly;
  rent and utilities only as payments; a big bill that is rare in its category
  is listed as a one-off and left out. It runs in the browser too, so a change
  moves the calendar at once.
- **Changes are typed edits**, not prose: a one-off on a day, a habit's
  times-a-week / amount / days skipped, a category cap. `cleanChange()` checks
  every field whoever produced it.
- **The planner is Sarvam 105B on Token Factory** (`/v2/chat/completions`,
  `completionsV2`) with tools: look at the month, the habits, past months,
  suggest cuts, and the three change tools. Tested live first: tool calls in
  ≈1.2–1.6 s a round, English and Telugu; v1 once returned nothing
  (`finish_reason: length`), so v2. The model never sees a figure it didn't get
  from a tool, and its reply is shown only if every number in it came from a
  tool or the user (`soundOpening` as in D43), else a code-written summary.
  Steps stream to the screen as they happen (NDJSON), so the user watches it
  work.
- **Sarvam Prism** (`sarvam-prism`, decisions API) answers one yes/no per
  habit: "a want rather than a need?", as a probability, with no text to
  invent figures in. Code ranks cuts by that × the habit's cost this month.
  Live: Swiggy 0.94, chai 0.93, movies 0.97, auto 0.47, kirana 0.04,
  vegetables 0.08, medicine 0.13, in ≈0.4 s.
- **Saving a plan** (revised the same evening, after the first browser check
  turned "stop chai" into a ₹1,900 dining cap that overwrote the user's own
  ₹3,000 one): a one-off becomes a dated payment that counts only in its
  month; a cap is saved only when the user asked for a limit, and says which
  cap it replaces; habit changes become one "Plan for <month>" note on Knows
  you (Ask reads it) and stay on this phone for the calendar. No new table.
  The server works it all out again from the user's data; nothing is saved
  without the user seeing the list and tapping Save.
- **The month**: this one, unless a week or less is left, then next month.
  A later month with no budget of its own uses the latest budget, and says so.
- **Not used:** Voice Agents (a WebSocket proxy outside Vercel and ₹3.50/min),
  Content Studio (its only API is dubbing), Cowork (no API).

### D45 — Plan becomes a chat with Kharcha: tools, web search, cards

**Dec 28, night.** The builder found the first Plan tab confusing and
restrictive ("is it even chattable?"): one box that only took planning
requests and refused everything else. They asked for a capable chat that uses
what Sarvam offers, can look things up on real websites, review bills and
move around the app, and is not restricted.
- **One chat for everything about money**, opening on how the month goes (no
  model call, instant) with suggestion chips. Reading changes nothing; the
  plan changes only when the user asks for a change, and even then it's a
  preview until Save (the trust rule).
- **Read tools over the user's own bills** (`lib/ledger.ts`, pure, tested):
  find bills by shop/item/category/dates, add up spending by shop, category,
  item, month or weekday, an item's price history with the usual price per
  unit at each shop, and **check one bill** line by line (do the lines add up,
  repeated lines, service charge, packaging/delivery/platform fees with their
  share, tax lines and unequal CGST/SGST, items dearer than usual). Plus what
  Kharcha knows, the month, habits and past months.
- **Web search through Sarvam Managed Agents** (`lib/sarvam/web.ts`): a Sarvam
  agent on `sarvam-105b` with the built-in `web_search`, found or created once
  per account by name. Live: petrol in Hyderabad in 5.6 s from 5 pages; the
  service-charge rule from consumeraffairs.gov.in and pib.gov.in in 7.8 s.
  Only the text the search tools returned counts as a source for numbers, not
  the web agent's own summary. Every page shows as a link on a card. Other
  options were worse: Brave and Google search are paid or closed, Tavily's
  keyless mode was rate-limited, shopping sites forbid scraping.
- **Compare options** rehearses 2–3 alternatives side by side without adding
  them to the plan. **Open a screen**: a whitelist (`lib/plan-pages.ts`,
  checked on the server and again in the browser); it navigates only when the
  user said "take me to", otherwise it shows a button. All spending takes
  `?q=` for this.
- **Cards come from tool results**, never from the model's words; replies may
  use short lists and bold. The number check now trims by sentence or line
  (`soundPrefix`), and allows the user's earlier messages, the dates, and
  0–10. Replies can be read out by Bulbul. Every step shows which Sarvam
  product did it, and each reply shows "Sarvam 105B · N tools · X s".
- **The first browser check found the model subtracting** ("₹3,641 left, down
  from ₹1,787"; "cut ₹6,000" when ₹4,213 was short). Now every change, compare
  and cut result carries the difference and the shortfall in words, worked out
  in code ("₹1,854 more left at the end than as planned now", "₹4,213 short"),
  and the prompt says to use those. Re-run live: all correct. Compare options
  can hold several changes ("stop Swiggy and chai").
- **Kept on the phone per account.** The chat thread and unsaved plan changes
  were in localStorage under fixed keys, so the next account on the same phone
  saw them. Keys now carry the user id, other accounts' keys are removed on
  load, and sign-out (or leaving sample data) clears all of it.
- Limits: 8 rounds, a 48 s deadline inside the route's 60 s, messages up to
  1,000 characters, the last 12 turns. Cost about ₹0.2–0.5 a message.
- **Not used:** `/v2/responses` (keeps no state, no built-in tools: no gain
  over chat completions); data.gov.in mandi prices (needs a personal key, and
  web search covers prices); embeddings (search by words is enough at this size).

### D46 — Explain in the app, at length; a Help page for the whole app

- **Why:** the builder, opening the Plan tab cold, could not tell what the
  January calendar was, what a "habit" was, or what "Stop" and "Half as often"
  would do, and read it as January already having happened. Short labels
  saved space but left a first-time user (and a judge) guessing.
- **The rule from now on:** any figure Kharcha shows that is not a record
  says so and says how it was worked out. The forecast is labelled "Forecast",
  states that January has not happened, and lists each subtraction from the
  budget, all from `lib/rehearse.ts`. Buttons say what they do ("Try going half
  as often") and the section says they save nothing.
- **A public `/help` page** (no sign-in, so a judge can read it from the
  login screen) covers every tab and the trust rules. It states plainly what
  the app does not do yet (for example, changing this month's budget). Each
  tab links to its own section with a "?" in its header.
- **Not done:** a guided tour or pop-up tips. They interrupt, and a page the
  user opens when confused is easier to keep correct.


### D47 — Daily usage limits and upload checks, now the app is public

- **Why:** a read-only audit (Dec 28) found that one request could drain the
  Sarvam account: a 500-page PDF (about 100 KB) labelled as a photo would reach
  Doc AI, which bills per page (₹1,250 in advanced mode). Nothing counted usage,
  and anyone can make unlimited guest accounts.
- **Uploads are checked by their bytes**, not the type the browser claims
  (`lib/file-check.ts`). PDFs: at most 2 pages for bills, 1 for monthly cards.
  A PDF whose pages can't be counted (compressed object streams) is refused
  with "upload a photo or screenshot instead": safer than guessing. Doc AI's
  wait now ends at 50 s, inside the 60 s function limit.
- **Per-account daily limits, per feature** (India days), sized so a judge's
  review uses a fraction: 30 bill scans, 10 monthly cards, 50 voice clips, 60
  Ask questions, 60 Plan messages, 40 web searches (at most 3 per message), 60
  notes, 20,000 characters read aloud. **A ₹150-a-day ceiling for the whole
  app**, counted in paise per call.
- **Where:** `public.usage`, `public.usage_global` and `use_quota()` in
  `supabase/schema.sql` (approved by the builder). The limits and costs live in
  the function, so a caller can't change them; one call can add at most a
  feature's daily limit. Users can read only their own usage and write none.
  `lib/usage.ts` calls it after the input checks and before Sarvam. Over a
  limit, the route returns 429 with a sentence saying what happened, when it
  resets, and what still works. If the counter itself fails, the request goes
  ahead: a reviewer must never be blocked by it.
- **Also:** security headers (no framing, nosniff, referrer policy, camera and
  mic for this site only); sign-up errors no longer pass Supabase's raw text.
- **Not done:** a server-only Supabase secret key for the counter (needs a new
  secret on Vercel; the per-call cap makes direct RPC calls no worse than real
  use); a CSP beyond frame-ancestors (risk of breaking the app the night before
  judging).

### D48 — The Analysis note's second language is a rewrite of the English
**Dec 29.** Amends D43 for the Analysis note (Ask is unchanged). Two separate
105B writings from the same facts picked different facts: on the live site
the English said "₹377 short" and the Telugu dropped it and added "8 Swiggy
orders" instead. Now 105B writes the English note from the facts and it is
checked as before; then 105B rewrites that note in the picked language
(`noteIn` in `lib/sarvam/analysis.ts`), told to keep the same facts in the
same order. The rewrite is shown only if it carries exactly the English
note's figures, none added and none dropped (`sameFigures` in
`lib/analysis.ts`), and says nothing about a year; otherwise only the English
shows. If the English fell back to the plain sentence, that sentence is
rewritten. Costs the same two calls, now one after the other (about 0.5–1 s
more). Live run (`npm run try:analysis`): 5 of 5 Telugu rewrites passed.
