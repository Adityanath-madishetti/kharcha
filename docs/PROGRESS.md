# Progress

Updated at meaningful milestones so a future session can resume without re-reading
the conversation. Newest day first.

---

## Dec 24 — prep (no commits; the build window opens Dec 25)

### Done

- **Plan settled** — see `docs/PLAN.md`. Product, scope, four Sarvam products,
  day-by-day schedule, verification, risks.
- **API bench built** (`test/`, standalone FastAPI playground, not part of the app).
  **Built, but mostly not tested** — confirmed by the builder:
  - `bulbul:v4-flash` — **ran**: Telugu and Hindi WAVs exist in `test/outputs/`.
  - `doc_ai.extract` — **untested**. Code exists, with a generated sample
    (`test/samples/receipt.png`, known total ₹1,848.00), but no extraction run has
    been checked.
  - `sarvam-105b` — **untested**. Code exists (reasoning off by default, falls back
    to `reasoning_content` when `content` is null).
  So Doc AI and 105B are still unproven against the live API.
- **10 Bulbul persona IDs read from the live roster** (263 personas) and recorded
  in `CLAUDE.md`. Removes a known Day 1 failure mode, since the roster changed in
  Oct 2026 and remembered IDs 400.
- **Memory files created**: `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.md`,
  `docs/DECISIONS.md`.

### Pending — today, before Dec 25

- [x] **Registered on Luma.**
- [x] **Joined the Discord.**
- [x] **API account has 1,000 credits** (₹1,000), not the 100 assumed when planning.
      ~50× projected usage, so testing need not be rationed.
- [~] **Test samples — partially collected.** Several handwritten slips are done
      and are on the builder's own device (not yet in the repo). Still to gather:
      - [ ] Printed: thermal kirana bill, restaurant receipt, a faded thermal slip,
            a long bill that wraps
      - [ ] Mixed: printed bill with a handwritten total or correction
      - [ ] Screenshots: UPI confirmation, Swiggy/Zomato order, bank debit SMS
      - [ ] True total written on (or listed for) every sample
      Full spec of the set is in `docs/PLAN.md` → Dec 24. Samples go into the
      app's `samples/` folder on Day 1, once the repo exists.
- [ ] **Run 3 samples through the bench** (`test/`): the code-mixed hero, the
      messiest handwriting, the no-structure slip. **Not urgent** — Day 1's parse
      endpoint can test them instead once it works. Doc AI has not been run on
      anything yet, so the first real run is also the first proof the API works.
- [x] **Supabase project created** — org + project `kharcha`, region South Asia
      (Mumbai), free tier, RLS-on-by-default enabled at creation.
- [x] **Vercel account created** (team slug `karcha`). Repo import happens Day 1.
- [x] **Google OAuth fully configured.** Google Cloud project `kharcha-518716`,
      Audience = External, scopes `userinfo.email` / `userinfo.profile` / `openid`
      (no sensitive or restricted scopes, so no verification review). Web client
      created with JS origin `http://localhost:3000` and the Supabase callback as
      redirect URI. Client ID + Secret saved in Supabase; provider enabled; skip
      nonce checks and allow-users-without-email both left off.

### Not started

Everything in the app. Days 1–5 are in `docs/PLAN.md`.

### Blockers

None.

### Carried into the build

- **Add the Vercel production URL to Google OAuth on Day 1**, as both an authorised
  JavaScript origin and an authorised redirect URI. Only `localhost:3000` is
  registered today, so Google sign-in will work locally and fail in production
  until this is done. This is the classic miss.
- **Rotate the Google client secret at some point** — it appeared in a screenshot
  during setup. Not urgent (testing-mode app, private conversation), but good
  hygiene: Google Cloud → Clients → add new secret → update Supabase → delete old.

### Notes for the next session

- **Do not create the git repo or commit before Dec 25.** Files on disk are fine;
  commits outside Dec 25–30 risk the authenticity scan.
- **Day 1 auth wiring** — the exact three steps (Supabase Site URL, Supabase
  Redirect URLs allowlist, Google JS origins) are spelled out in `docs/PLAN.md` →
  Day 1. Only this is left of auth setup; the Supabase callback is already
  registered with Google.
- **Day 1 should not assume Doc AI works.** It hasn't been run yet. The first
  task after scaffolding is one real `extract()` call; if it fails, that's the
  morning's problem to solve before anything else is built on it. Unknowns: whether
  the call works at all, its accuracy on real handwritten slips, and Google OAuth
  redirect URIs.
- Day 2 should finish manual entry early — it's the safety net if voice gets cut
  on Day 3.
