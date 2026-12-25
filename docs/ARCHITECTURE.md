# Kharcha architecture

What is built and deployed today, drawn from the code. Planned features are in
their own section at the end, drawn dashed.

The shipped slice: sign in, photograph any bill, read it with Sarvam Vision,
check the draft, save it, see it in your list.

## 1. System context (C4 level 1)

```mermaid
flowchart LR
    user(["Person on a phone browser"])
    kharcha["Kharcha<br/>Next.js app on Vercel"]
    supabase[("Supabase<br/>Auth + Postgres")]
    sarvam["Sarvam AI<br/>Doc AI, sarvam-vision-v1"]

    user -- "HTTPS: sign in, upload bill photo, confirm and save" --> kharcha
    kharcha -- "Auth and SQL as the signed-in user, RLS enforced" --> supabase
    kharcha -- "Server-side only, api-subscription-key header" --> sarvam
```

The browser never talks to Sarvam and never sees the Sarvam key. It talks to
Supabase only through the app, using the public publishable key, which grants
nothing beyond what row-level security allows.

## 2. Containers (C4 level 2)

```mermaid
flowchart TB
    user(["Phone browser"])

    subgraph vercel["Vercel: Next.js 16 app"]
        proxy["proxy.ts<br/>refreshes Supabase session on every request,<br/>redirects signed-out users to /login"]
        pages["Pages<br/>/login, / (scan + saved list)"]
        capture["components/capture.tsx<br/>client: downscale photo, show draft"]
        authActions["Server actions<br/>app/login/actions.ts<br/>signIn, signUp, signOut"]
        callback["Route handler<br/>GET /auth/callback<br/>email-confirm code to session"]
        parse["Route handler<br/>POST /api/receipts/parse"]
        save["Server action<br/>app/actions.ts saveReceipt"]
        sarvamLib["lib/sarvam/client.ts + docai.ts<br/>server-only"]
    end

    subgraph supa["Supabase"]
        sbAuth["Supabase Auth<br/>email + password"]
        db[("Postgres<br/>5 tables, RLS own-rows")]
    end

    docai["Sarvam Doc AI<br/>sarvam-vision-v1, extract job"]

    user --> proxy --> pages
    pages --> capture
    pages --> authActions
    capture -- "multipart upload" --> parse
    capture -- "confirmed draft" --> save
    authActions --> sbAuth
    callback --> sbAuth
    proxy -- "getClaims" --> sbAuth
    parse -- "currentUserId" --> sbAuth
    parse --> sarvamLib --> docai
    save -- "insert as user" --> db
    pages -- "select last 20 receipts" --> db
```

Every Supabase call goes through a per-request server client built from the
user's cookies (`lib/supabase/server.ts`), so Postgres RLS, not app code,
decides which rows a user can touch. `proxy.ts` skips the redirect for `/api`,
so the parse route does its own sign-in check before it spends Sarvam credits.

## 3. Scan and save

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant C as Capture (browser)
    participant P as POST /api/receipts/parse
    participant D as Sarvam Doc AI
    participant S as saveReceipt (server action)
    participant DB as Supabase Postgres

    U->>C: Pick or snap a photo or PDF
    C->>C: Re-encode to JPEG, 2000px long edge, quality 0.85 (Vercel body cap 4.5 MB)
    C->>P: multipart file
    P->>P: Signed in? JPEG/PNG/WebP/PDF? Under 4 MB?
    P->>D: docAi.extract with receipt JSON schema, language indic
    loop until terminal status, backoff 1s to 4s, 90s deadline
        P->>D: getStatus(jobId)
    end
    P->>D: getResults(jobId)
    P-->>C: Draft receipt: source_type, merchant, date, total, items
    C-->>U: Draft card, plus a warning if items do not sum to the total
    Note over C,DB: Nothing is stored until the user confirms
    U->>C: Tap "Looks right — save"
    C->>S: saveReceipt(draft)
    S->>S: Check session, cleanDraft re-validates every field, reject if no total
    S->>DB: insert receipts row (user_id defaults to auth.uid())
    S->>DB: insert line_items rows
    alt line_items insert fails
        S->>DB: delete the receipts row
    end
    S-->>C: ok, revalidate /
    C-->>U: Saved list refreshes
```

One Doc AI call handles handwritten slips, printed bills and UPI or bank-SMS
screenshots. A screenshot comes back with a total and no line items, which is a
valid draft, not an error.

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
        text source_type
        text merchant
        text merchant_en
        date receipt_date
        numeric total
        text image_path
        jsonb raw
    }
    LINE_ITEMS {
        uuid id PK
        uuid receipt_id FK
        uuid user_id FK "copied in for RLS"
        int position
        text description "original script"
        text description_en
        text normalized_name
        text quantity
        numeric unit_price
        numeric amount
        text category
        boolean is_corrected
    }
    KNOWLEDGE {
        uuid id PK
        uuid user_id FK
        text kind "commitment, goal, context, target"
        text raw_text
        numeric amount
        int due_day
        date target_date
        boolean active
    }
```

Source: `supabase/schema.sql`. RLS is on for all five tables: an "own rows"
policy (`auth.uid() = user_id`, or `= id` for profiles) for every operation,
plus a restrictive insert policy so a line item can only point at a receipt the
same user owns. `anon` has no grants. Today the app writes only `receipts` and
`line_items`; the other tables and columns such as `merchant_en` and
`normalized_name` are ready for the planned features below.

## 5. Planned, not built yet

Everything dashed below is in `docs/PLAN.md` but **not in the code yet**.

```mermaid
flowchart LR
    app["Kharcha app<br/>(built)"]

    subgraph planned["Planned"]
        knowledge["POST /api/knowledge<br/>commitments, goals, context"]
        ask["POST /api/ask<br/>can I afford this?"]
        budget["/api/budget<br/>what's left this month"]
        analysis["/api/analysis<br/>monthly breakdown + short note"]
    end

    stt["Saaras STT<br/>saaras:v4"]
    tts["Bulbul TTS<br/>bulbul:v4-flash"]
    llm["Sarvam 105B<br/>sarvam-105b"]
    translate["Sarvam Translate<br/>mayura:v1"]

    app -.-> knowledge
    app -.-> ask
    app -.-> budget
    app -.-> analysis
    knowledge -.-> stt
    knowledge -.-> llm
    ask -.-> stt
    ask -.-> llm
    ask -.-> tts
    analysis -.-> llm
    app -.-> translate

    classDef todo stroke-dasharray: 5 5,fill:#f6f6f6,color:#555
    class knowledge,ask,budget,analysis,stt,tts,llm,translate todo
```

The rule for these when they land: every figure comes from SQL, and Sarvam 105B
only writes prose around numbers it was handed. Voice input (Saaras) is capped
at 30 seconds per request. Also not built: Google sign-in, keeping receipt
images in Supabase Storage, and editing a draft's fields before saving.
