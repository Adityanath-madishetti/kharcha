# Kharcha architecture

What is built and deployed today, drawn from the code. Planned features are in
their own section at the end, drawn dashed.

The shipped app: sign in with Google or email, or try a private copy of sample
data as a guest. Add a kharcha by photo or PDF (Sarvam Vision), by voice (Sarvam
Dictate) or by typing, check every field before saving, and see what's left to
spend after payments and goal savings. Knows you holds payments, goals, spending
caps and notes, told by typing or speaking (Saaras) and turned into cards by
Sarvam 105B. Ask answers "can I afford this?" and Bulbul reads it aloud. Analysis
explains the month. Plan is a chat on Sarvam 105B (Token Factory) with tools over
the user's own data, Sarvam Prism and Managed Agents web search, beside a
forecast of the month. The monthly bill check reads a vendor's card. English plus
one Indian language throughout (Mayura, Transliterate). Daily usage limits are
enforced in the database. Every figure is computed in code; the model only words it.

## 1. System context (C4 level 1)

```mermaid
flowchart LR
    user(["Person on a phone browser"])
    kharcha["Kharcha<br/>Next.js app on Vercel"]
    supabase[("Supabase<br/>Auth + Postgres")]
    google["Google<br/>identity provider"]
    docai["Sarvam Doc AI<br/>sarvam-vision-v1"]
    mayura["Sarvam Translate<br/>mayura:v1"]
    llm["Sarvam 105B<br/>sarvam-105b"]
    stt["Sarvam Saaras<br/>saaras:v4"]
    dictate["Sarvam Dictate<br/>dictate-v1"]
    translit["Sarvam Transliterate"]
    tts["Sarvam Bulbul<br/>bulbul:v4-flash"]
    prismCtx["Sarvam Prism<br/>sarvam-prism"]
    webCtx["Sarvam Managed Agents<br/>web_search on sarvam-105b"]

    user -- "HTTPS: sign in, scan or type a bill, confirm, browse" --> kharcha
    kharcha -- "Auth and SQL as the signed-in user, RLS enforced" --> supabase
    supabase -- "Google sign-in via OAuth redirects" --> google
    kharcha -- "Read a bill photo, server-side" --> docai
    kharcha -- "Shop and item names to English, server-side" --> mayura
    kharcha -- "Notes about rent, goals, caps to proposed cards, server-side" --> llm
    kharcha -- "Spoken note or question to text, server-side" --> stt
    kharcha -- "Ask's answer to speech, server-side" --> tts
    kharcha -- "Plan: tool calls on Token Factory v2, server-side" --> llm
    kharcha -- "Plan: want or need, per habit" --> prismCtx
    kharcha -- "Plan chat: look up prices and rules on the web" --> webCtx
    kharcha -- "Spoken expense to a draft bill, server-side" --> dictate
    kharcha -- "Search word to Telugu or Hindi script, server-side" --> translit
```

The browser never talks to Sarvam and never sees the Sarvam key: every Sarvam
call goes through `lib/sarvam/client.ts`, which imports `server-only` so the
build fails if it is ever bundled for the browser. Google is reached only
through Supabase Auth; the app never handles a Google token. The app talks to
Supabase with the public publishable key, which grants nothing beyond what
row-level security allows.

## 2. Containers (C4 level 2)

```mermaid
flowchart TB
    user(["Phone browser"])

    subgraph vercel["Vercel: Next.js 16 app, functions in bom1 Mumbai"]
        proxy["proxy.ts<br/>refreshes the Supabase session on every request,<br/>sends signed-out users to /login<br/>(except /login, /auth, /language, /help)"]
        pages["Server pages<br/>/ home: budget, left to spend, still to come, category bars, recent<br/>/knows: what Kharcha knows<br/>/ask: can I afford this?<br/>/analysis: pace, limits, what moved, paid more<br/>/plan: rehearse the month, plan with Kharcha<br/>/add, /check (monthly bill), /spending, /bills/id, /bills/id/edit<br/>/language: English plus one (cookie)<br/>/login, /login/email<br/>/help: how every tab works (public)"]
        client["Client components<br/>add-flow.tsx: choose, say it, reading, error, confirm<br/>bill-check.tsx: card, arrangement, worked sum<br/>receipt-form.tsx: confirm and correct, Show in English<br/>spending-list.tsx: search (with transliteration) and category filter<br/>knows-input.tsx, card-editor.tsx, knowledge-item.tsx<br/>voice-button.tsx: record up to 30 s<br/>ask-box.tsx: question, verdict, figures, Hear it<br/>analysis-note.tsx: fetches the note<br/>plan-screen.tsx, plan-chat.tsx, plan-cards.tsx, plan-month.tsx: chat, cards, month, calendar, habits"]
        authActions["Server actions<br/>app/login/actions.ts<br/>signIn, signUp, signInWithGoogle, signOut<br/>tryDemo: anonymous guest + demo seed"]
        callback["Route handler<br/>GET /auth/callback<br/>exchangeCodeForSession"]
        dataActions["Server actions<br/>app/actions.ts<br/>saveReceipt, updateReceipt, deleteReceipt, setBudget<br/>saveKnowledge, updateKnowledge, deleteKnowledge, markPaid, unmarkPaid"]
        parse["Route handler<br/>POST /api/receipts/parse"]
        translate["Route handler<br/>POST /api/translate"]
        prices["Route handler<br/>POST /api/prices<br/>price memory check"]
        knowledgeApi["Route handler<br/>POST /api/knowledge<br/>note in, proposed cards out"]
        speechApi["Route handler<br/>POST /api/speech<br/>voice clip in, text out"]
        sayApi["Route handler<br/>POST /api/receipts/speak<br/>spoken expense in, draft bill out"]
        vendorApi["Route handlers<br/>POST /api/vendor/read: card photo in, dates out<br/>POST /api/vendor/arrangement: sentence in, boxes out"]
        translitApi["Route handler<br/>POST /api/transliterate<br/>search word in, same word in Telugu/Hindi script out"]
        askApi["Route handler<br/>POST /api/ask<br/>question in, verdict + figures + answer out"]
        planApi["Route handler<br/>POST /api/plan<br/>message in, streamed steps, cards, changes, reply out<br/>lib/ledger.ts read tools over the bills<br/>Server action lockInPlan: changes to Knows-you cards"]
        speakApi["Route handler<br/>POST /api/speak<br/>answer text in, audio out"]
        noteApi["Route handler<br/>POST /api/analysis/note<br/>findings re-read, note out"]
        reads["lib/khata.ts, lib/prices.ts, lib/knows.ts, lib/analysis-data.ts reads<br/>+ budget.ts, knowledge.ts, ask.ts, price.ts, analysis.ts, categories.ts, pricing.ts, receipts.ts, dates.ts"]
        sarvamLib["lib/sarvam<br/>client.ts, docai.ts, translate.ts, chat.ts, stt.ts, dictate.ts, vendor.ts, transliterate.ts, ask.ts, price.ts, analysis.ts, tts.ts, planner.ts, prism.ts, web.ts<br/>server-only"]
    end

    subgraph supa["Supabase"]
        sbAuth["Supabase Auth<br/>Google, email and password, anonymous guests"]
        db[("Postgres<br/>5 tables, RLS own rows<br/>+ usage, usage_global and use_quota():<br/>daily limits per account and for the app")]
    end

    google["Google OAuth"]
    docai["Sarvam Doc AI<br/>sarvam-vision-v1"]
    mayura["Sarvam Translate<br/>mayura:v1"]
    llm["Sarvam 105B<br/>sarvam-105b<br/>(v1, and Token Factory v2 for Plan)"]
    prism["Sarvam Prism<br/>sarvam-prism"]
    web["Sarvam Managed Agents<br/>chat.sarvamclaw.sarvam.ai<br/>web_search"]
    stt["Sarvam Saaras<br/>saaras:v4"]
    dictate["Sarvam Dictate<br/>dictate-v1"]
    translit["Sarvam Transliterate"]
    tts["Sarvam Bulbul<br/>bulbul:v4-flash"]

    user --> proxy --> pages
    pages --> client
    pages -- "login form, account menu" --> authActions
    pages -- "loadHome, loadAllReceipts, loadReceipt" --> reads
    reads -- "select as user" --> db
    client -- "multipart photo" --> parse
    client -- "names to translate" --> translate
    client -- "items to price-check" --> prices
    prices -- "past line items as user" --> db
    prices --> sarvamLib
    client -- "note to read" --> knowledgeApi
    knowledgeApi --> sarvamLib
    client -- "multipart voice clip" --> speechApi
    speechApi --> sarvamLib
    client -- "search word in English letters" --> translitApi
    translitApi --> sarvamLib
    client -- "card photo, arrangement sentence" --> vendorApi
    vendorApi --> sarvamLib
    client -- "spoken expense clip" --> sayApi
    sayApi -- "shop names as user" --> db
    sayApi --> sarvamLib
    client -- "question" --> askApi
    askApi -- "loadHome, loadKnowledge as user" --> reads
    askApi --> sarvamLib
    client -- "plan message, changes so far" --> planApi
    planApi -- "loadPlanContext, loadLedger as user" --> reads
    planApi --> sarvamLib
    client -- "answer to read out" --> speakApi
    client -- "note, please" --> noteApi
    noteApi -- "loadAnalysis as user" --> reads
    noteApi --> sarvamLib
    speakApi --> sarvamLib
    client -- "confirmed draft, delete, budget" --> dataActions
    dataActions -- "insert, update, delete as user" --> db
    proxy -- "getClaims" --> sbAuth
    authActions --> sbAuth
    callback --> sbAuth
    sbAuth --> google
    parse --> sarvamLib
    translate --> sarvamLib
    sarvamLib --> docai
    sarvamLib --> mayura
    sarvamLib --> llm
    sarvamLib --> stt
    sarvamLib --> dictate
    sarvamLib --> translit
    sarvamLib --> tts
    sarvamLib --> prism
    sarvamLib -- "Bearer key, SSE" --> web
```

Functions run in Vercel's Mumbai region (`bom1`, set in `vercel.json`), next to
the Supabase project in `ap-south-1`, so each page's database round trip stays
in India (D29). Home, all spending and a bill each have a `loading.tsx`
skeleton, and `app/error.tsx` catches a page that fails to load.

Every Supabase call goes through a per-request server client built from the
user's cookies (`lib/supabase/server.ts`), so Postgres RLS, not app code,
decides which rows a user can touch. `proxy.ts` skips the redirect for `/api`,
so the parse and translate routes each check sign-in (`currentUserId`) before
they spend Sarvam credits.

Every figure on screen comes from SQL rows summed in pure, unit-tested
functions: `leftToSpend` (budget minus this month's spend, minus payments still
to come and goal set-asides from `summarize` in `lib/knowledge.ts`, plus a
per-day figure), `spendByCategory` (each item's amount to its category, the rest of the
bill to the bill's main category) and `cleanDraft`. A bill counts in the month
of its `receipt_date`, or its save date when it has none. Vitest covers
`lib/budget`, `categories`, `dates`, `knowledge`, `pricing`, `receipts` and
`translate-text` in `tests/`.

## 3. Scan, confirm and save

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant A as AddFlow (browser)
    participant P as POST /api/receipts/parse
    participant D as Sarvam Doc AI
    participant F as ReceiptForm (browser)
    participant T as POST /api/translate
    participant M as Sarvam Translate
    participant S as saveReceipt (server action)
    participant DB as Supabase Postgres

    U->>A: Snap a bill, or pick a photo or PDF from the gallery
    A->>A: Reading screen. Re-encode to JPEG, 2000px long edge, quality 0.85
    A->>P: multipart file
    P->>P: Signed in? JPEG, PNG, WebP or PDF? Under 4 MB?
    P->>D: docAi.extract with the receipt schema incl. categories, language indic
    loop until terminal status, backoff 1s to 4s, 90s deadline
        P->>D: getStatus(jobId)
    end
    P->>D: getResults(jobId)
    P-->>A: Draft: source_type, merchant, category, date, total, items
    alt request failed, or no total and no items
        A-->>U: Error screen. Try another photo, or type it instead
    else draft found
        A->>F: Confirm screen with the draft
    end
    Note over F,DB: Nothing is stored until the user taps Save
    opt Show in English
        U->>F: Tap Show in English
        F->>T: Names in another script that have no English yet
        T->>M: One call per unique name, 6 in parallel, auto to en-IN
        M-->>T: English text
        T-->>F: English names, same order
    end
    U->>F: Fix any field or item category, tap Save
    F->>T: Fill any English still missing. If this fails, save goes ahead
    F->>S: saveReceipt(draft, source)
    S->>S: Check session. cleanDraft re-validates every field, sets normalized_name and the main category
    S->>DB: insert receipts row (user_id defaults to auth.uid())
    S->>DB: insert line_items rows
    alt line_items insert fails
        S->>DB: delete the receipts row
    end
    S-->>F: ok, revalidate the layout
    F-->>U: Back to home with left to spend updated
```

One Doc AI call handles handwritten slips, printed bills and UPI or bank-SMS
screenshots. A screenshot comes back with a total and no line items, which is a
valid draft, not an error. Translate makes one Mayura call per name, because
batching names into one newline-joined call mistranslated them; plain ASCII
names pass through with no call. Originals stay in `merchant` and
`description`; English goes beside them.

`cleanDraft` (`lib/receipts.ts`) runs on the server for every save: it keeps
names to 200 characters and items to 200, drops non-numeric amounts, derives
`normalized_name` from the English name (lower-cased, trimmed) and sets the
bill's `category` to the category with the most spend among its items, else the
user's pick, else `other`.

The same `ReceiptForm` serves three paths. **Type it** (`/add?mode=type`, or
from the chooser or error screen) opens it on a blank draft and saves with
`source = manual`. **Edit** (`/bills/[id]/edit`) calls `updateReceipt`, which
updates the receipt, deletes its line items and re-inserts them with
`is_corrected = true`. **Delete** on `/bills/[id]` calls `deleteReceipt`; line
items go with it by `on delete cascade`.

### Google sign-in

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant L as /login page
    participant A as signInWithGoogle (server action)
    participant SA as Supabase Auth
    participant G as Google
    participant C as GET /auth/callback

    U->>L: Tap Continue with Google
    L->>A: form submit
    A->>A: signInWithOAuth builds the Supabase authorize URL, PKCE verifier saved in a cookie
    A-->>U: redirect to Supabase authorize, return address is this app's /auth/callback
    U->>SA: GET authorize
    SA-->>U: redirect to Google
    U->>G: Pick account and consent
    G-->>U: redirect to the Supabase callback
    U->>SA: GET Supabase callback
    SA-->>U: redirect to /auth/callback with a one-time code
    U->>C: GET /auth/callback with code
    C->>SA: exchangeCodeForSession(code)
    SA-->>C: session
    C-->>U: session cookies set, redirect to /
```

Google redirects only to the Supabase callback, never to the app. If there is
no code or the exchange fails, `/auth/callback` sends the user to
`/login?error=cancelled` (they backed out at Google) or `/login?error=google`.
It always redirects to the app's own pages, never to a URL from the query
string. Email and password (`/login/email`, `signIn` and `signUp`) is the
fallback; the sign-up confirmation link also lands on `/auth/callback`.

### Price memory

`POST /api/prices` takes the items on the confirm screen, gets an English name
for any written in another script (Sarvam Translate, so "టమాటా" and "Tomato"
share the key `tomato`), reads the user's past line items with those keys and
returns one flag or null per item. The rules are plain arithmetic in
`lib/pricing.ts`: prices compared per unit (kg, litre, piece, packet), at least
2 past purchases, at least 15% more and at least ₹5 more on the line; "usual"
is the median at the shop you mostly buy it from. Home's price note
(`loadOvercharge` in `lib/prices.ts`) is the newest such line in the last two
weeks, compared only with purchases made before it. No AI decides a flag (D30).

## 4. Data model

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "has"
    AUTH_USERS ||--o{ BUDGETS : "sets"
    AUTH_USERS ||--o{ RECEIPTS : "owns"
    AUTH_USERS ||--o{ KNOWLEDGE : "tells"
    RECEIPTS ||--o{ LINE_ITEMS : "contains"
    AUTH_USERS ||--o{ LINE_ITEMS : "owns"

    PROFILES {
        uuid id PK "= auth.users.id"
        text preferred_language "default te-IN"
        boolean show_english
    }
    BUDGETS {
        uuid id PK
        uuid user_id FK
        date month "first of month, unique per user"
        numeric amount
    }
    RECEIPTS {
        uuid id PK
        uuid user_id FK
        text source "photo, voice, manual"
        text source_type "Doc AI guess"
        text merchant "original script"
        text merchant_en "Sarvam Translate"
        text category "main category, one of 12 keys"
        date receipt_date
        numeric total
        text image_path
        jsonb raw "draft as confirmed"
        timestamptz created_at
    }
    LINE_ITEMS {
        uuid id PK
        uuid receipt_id FK
        uuid user_id FK "copied in for RLS"
        int position
        text description "original script"
        text description_en "Sarvam Translate"
        text normalized_name "price-memory key"
        text quantity
        numeric unit_price
        numeric amount
        text category "one of 12 keys"
        boolean is_corrected "true after an edit"
    }
    KNOWLEDGE {
        uuid id PK
        uuid user_id FK
        text kind "commitment, goal, context, target"
        text raw_text "what the user wrote, any language"
        text label "short English name"
        numeric amount
        int due_day "monthly payment"
        date target_date "goal date or one-off payment"
        text category "one of 12 keys"
        date paid_month "month last marked paid"
        boolean active
    }
```

Source: `supabase/schema.sql`. RLS is on for all five tables: an "own rows"
policy (`auth.uid() = user_id`, or `= id` for profiles) for every operation,
plus a restrictive insert policy so a line item can only point at a receipt the
same user owns. `anon` has no grants.

The Dec 26 migration added `receipts.category` and a check constraint on both
`receipts.category` and `line_items.category` that allows only the 12 keys in
`lib/categories.ts`: `groceries`, `vegetables`, `dining`, `transport`, `fuel`,
`bills`, `rent`, `shopping`, `health`, `education`, `entertainment`, `other`.
Doc AI assigns a category per item and per bill; the user can change any of
them on the confirm screen.

Today the app writes `budgets` (one row per month, upserted), `receipts`,
`line_items` and `knowledge`. `profiles` and `receipts.image_path` exist but are
not used yet. The knowledge migration added `paid_month` and checks on amount,
category and text length.

## 5. Knows you (the knowledge layer)

```mermaid
sequenceDiagram
    actor U as User
    participant K as /knows (knows-input.tsx)
    participant V as POST /api/speech
    participant T as Saaras STT
    participant A as POST /api/knowledge
    participant L as Sarvam 105B
    participant S as saveKnowledge
    participant D as Postgres (knowledge)
    opt Spoken instead of typed
        U->>K: tap the mic, speak (stops itself at 30 s)
        K->>V: audio clip (max 3 MB)
        V->>T: saaras:v4, language auto-detect
        T-->>V: text, numbers as digits, language
        V-->>K: text into the note box ("Heard in Telugu")
    end
    U->>K: "Rent is ₹8,000 on the 5th" (any language), edited if needed
    K->>A: { text } (max 500 chars)
    A->>L: system prompt + note, reasoning "low", plain JSON reply
    L-->>A: {"cards":[...]}
    A->>A: jsonObject + cleanCard + rollForward
    A-->>K: proposed cards (nothing saved)
    U->>K: check, correct, remove cards
    K->>S: confirmed cards + what the user wrote
    S->>S: cleanCard + cardProblem again
    S->>D: insert as the user (RLS)
```

Four kinds share one table: a **payment** (monthly on a day, or once on a date),
a **goal** (amount by a date), a **spending cap** (category and monthly amount)
and a **keep-in-mind** note. `summarize()` in `lib/knowledge.ts` turns the rows
into this month's figures:

- A payment counts against left to spend until it is marked paid this month. A
  monthly payment whose day had already passed in the month it was added starts
  next month. A one-off counts only in its own month.
- A goal sets aside its amount spread evenly over the months from when it was
  added to the goal month, rounded up (D27: no saved balance).
- "Mark paid" can also add the payment to the khata as a bill dated today, so
  the money moves from "still to pay" to "spent" and left to spend holds still.

Sarvam 105B only proposes: amounts come from the user's own words, every card is
shown and editable, and nothing is saved without Save (D31). A spoken note lands
in the note box as text first, so a misheard word is fixed before 105B reads it
(D32).

## 6. Ask: can I afford this?

```mermaid
sequenceDiagram
    actor U as User
    participant B as /ask (ask-box.tsx)
    participant A as POST /api/ask
    participant D as Postgres (as user)
    participant L as Sarvam 105B
    participant S as POST /api/speak
    participant T as Bulbul TTS
    U->>B: "Can I afford ₹3,000 headphones?" typed, or spoken (Saaras, auto-asks)
    B->>A: { question, language?, amount? (a price the user corrected) }
    par
        A->>D: budget, this month's bills, Knows-you cards
    and
        A->>L: which figure is the price? reply {amount, quote}
        L-->>A: {"amount":3000,"quote":"₹3,000"} or null
    end
    A->>A: resolvePrice: quote must be in the question and say that amount,<br/>compared with askAmount (patterns); disagreement flagged
    A->>A: askFacts: left, left after, per day, verdict (fine / tight / over)
    A->>L: fact sheet + question, reasoning off, answer in the question's language
    L-->>A: 2–3 sentences
    A->>A: checkAnswer: every number must be in the facts, else plainAnswer
    A-->>B: verdict, figures, answer
    B->>S: { answer, lang }
    S->>T: bulbul:v4-flash, the language's voice
    T-->>B: audio, played straight away where the browser allows
```

The verdict and every figure on the card come from arithmetic in
`lib/ask.ts`. 105B is told the verdict and may only repeat the figures it was
given; a reply with any other number is discarded for a plain English answer
built from the same facts (D33). The price is read by patterns and by 105B,
which must quote the words it read it from; code confirms the quote before
using it, flags disagreement, and the price on the card is tappable to correct
(D34). Nothing is saved.

## 7. Analysis

```mermaid
sequenceDiagram
    actor U as User
    participant P as /analysis (server page)
    participant D as Postgres (as user)
    participant N as analysis-note.tsx
    participant A as POST /api/analysis/note
    participant L as Sarvam 105B
    U->>P: open the tab
    P->>D: budget, last + this month's bills with items, older priced lines, Knows-you cards
    P->>P: analyse(): pace, caps, what moved, paid more, small ones, price creep, where it went, driver
    P-->>U: every card and figure, plus the template note
    N->>A: {} (a language at most)
    A->>D: same reads again (the browser sends no figures)
    A->>A: noteFacts(driver): plain lines; no driver → calm line, no model call
    A->>L: facts, reasoning off, no advice but the cheaper shop
    L-->>A: 2–3 sentences
    A->>A: every number must be in the facts, else plainNote
    A-->>N: note, swapped in under the headline
```

All arithmetic is in `lib/analysis.ts` (pure, tested on its own and on the
demo seed). Comparisons are the same days of last month; rent, bills and
Mark-paid bills stay out of pace and "what moved"; each card has a data floor
and hides below it (D35).

## 8. Demo mode

```mermaid
sequenceDiagram
    actor V as Visitor
    participant L as /login
    participant S as Supabase Auth
    participant A as tryDemo (server action)
    participant D as Postgres (as the guest)
    L->>S: GET /auth/v1/settings (cached 1 min)
    S-->>L: anonymous_users on → show "Try with sample data"
    V->>A: tap the button
    A->>S: signInAnonymously()
    S-->>A: guest session (cookie)
    A->>D: insert the demo seed with fresh ids (RLS: own rows)
    A-->>V: redirect to Home, guest strip shown
    V->>A: Leave
    A->>D: delete the guest's rows, then sign out
```

Each guest is a real Supabase user with no email, so RLS treats them like any
other account and they never see each other's data (D36).

## 9. Say it: a spoken expense

```mermaid
sequenceDiagram
    actor U as User
    participant A as add-flow.tsx (Say it)
    participant R as POST /api/receipts/speak
    participant D as Postgres (as the user)
    participant S as Sarvam Dictate (dictate-v1)
    participant P as lib/spoken.ts
    U->>A: tap, speak (30 s max), Done
    A->>R: multipart clip
    R->>D: 30 most-used shop names
    R->>S: clip + output_rules (JSON bill) + vocabulary, language auto
    S-->>R: finished text (numbers as digits) + JSON record
    R->>P: spokenDraft(record, heard, today)
    P-->>R: draft: amounts kept only if said, total said or summed in code
    R-->>A: draft + what was heard
    A->>U: confirm form under "You said …"
    U->>A: fix anything, Save
```

Nothing is saved by the route. The saved bill has `source = 'voice'` and
`source_type = 'spoken'` (D38).

## 10. Monthly bill check

```mermaid
sequenceDiagram
    actor U as User
    participant C as bill-check.tsx
    participant R as POST /api/vendor/read
    participant A as POST /api/vendor/arrangement
    participant DA as Doc AI (sarvam-vision-v1)
    participant L as Sarvam 105B
    participant V as lib/vendor.ts (in the browser)
    U->>C: snap the vendor's card
    C->>R: photo
    R->>DA: extract, monthly-card schema
    DA-->>C: dates with marks, rate, totals written
    U->>C: "1 litre a day, 1½ on Sundays, ₹62, away 10 to 14"
    C->>A: sentence
    A->>L: propose the boxes (reasoning off)
    L-->>C: boxes, rate and away dates kept only if said
    U->>C: check the boxes, fix any misread date
    C->>V: checkBill(arrangement, card, month)
    V-->>U: worked sum, dates that differ, card's own sums
    U->>C: Add to khata → the usual confirm form
```

Nothing is saved until the confirm form's Save (D39).

Reached from Home ("Add a kharcha") and from Add, right after Type it (D42).
"Try with a sample card" sends `public/demo/milk-card.png` and a matching
sentence through the same two routes, so the sample is a real read.

## 11. Language: English plus one

```mermaid
flowchart LR
    U["User"] -->|"picks on /language<br/>(chip on Home and sign-in)"| C["cookie kharcha-lang"]
    C --> L["root layout: LangProvider"]
    L --> T["T labels: English + translation<br/>from lib/i18n/ui.json"]
    C --> A["POST /api/ask, /api/analysis/note"]
    A -->|"Ask: same facts, two calls<br/>Note: English, then a rewrite (D48)"| M["Sarvam 105B<br/>English + the second language"]
    A -->|"the non-English one"| B["Bulbul (bulbul:v4-flash)<br/>Odia: English voice"]
    S["npm run i18n (offline)"] -->|"label + where it appears"| M2["Sarvam 105B"]
    M2 -->|"checked: script, no Latin, figures"| J["lib/i18n/ui.json (committed)"]
    J --> T
```

The picker offers English and ten Indian languages (D43). Labels are looked
up, never translated at run time; Ask's answers are written in both languages
from the same figures and checked like any other answer. The Analysis note is
written in English, then rewritten in the second language, which must keep
exactly the English note's figures (D48).

## 12. Plan: a chat with Kharcha

```mermaid
flowchart LR
    D[("bills + line items + Knows you + budget")] --> R["lib/rehearse.ts<br/>the month day by day,<br/>run-out day, compare options"]
    D --> L["lib/ledger.ts<br/>find bills, totals, item prices,<br/>check one bill"]
    R --> S["/plan screen<br/>opening outlook, chat, cards,<br/>calendar, habits, Your plan"]
    U["User: typed or spoken (Saaras)"] --> P["POST /api/plan<br/>streams steps, cards, reply"]
    P <-->|"tool calls, up to 8 rounds"| M["Sarvam 105B on Token Factory<br/>/v2/chat/completions"]
    P -->|"read tools"| L
    P -->|"month, habits, change tools,<br/>compare_options"| R
    P -->|"suggest_cuts: want or need?"| X["Sarvam Prism<br/>sarvam-prism"]
    P -->|"search_web"| W["Sarvam Managed Agents<br/>web_search: pages + citations"]
    P -->|"cards from tool results,<br/>reply (numbers only from tools),<br/>open_page (whitelisted)"| S
    S -->|"Listen"| B["Sarvam Bulbul"]
    S -->|"Save the plan (user confirms)"| K["lockInPlan: payments, caps,<br/>a plan note in Knows you"]
    K --> D
```

The model chooses what to look up and which edit to make; code works out every
figure, builds every card and checks every edit (D44, D45). Reading changes
nothing; plan changes are previews until the user saves them.

## 13. Planned, not built yet

Keeping receipt images in Supabase Storage.
