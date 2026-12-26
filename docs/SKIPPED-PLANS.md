# Skipped plans

Enhancements the builder chose to postpone. These are **not core functionality**:
the product works without them, and each is a candidate for after the core is done.

**Only the builder adds entries here.** Claude records an item only when the builder
explicitly pushes it to later; Claude never decides on its own that something
belongs in this file. Newest first.

---

## Paid-only polish: Kharcha's name on Google's sign-in page
**Pushed Dec 26.** Google's sign-in page says "to continue to
**ymbmdcmbfhjhgbheydsf.supabase.co**" instead of "Kharcha", because Google sends the
user back to Supabase's own address. Sign-in works fine; this is cosmetic.

**Why it was skipped:** both fixes cost money or add risk, and the project is
zero-cost by design.

**To do it later, either:**
- **Supabase custom domain** (paid add-on, needs a Pro plan): serve Supabase Auth
  from e.g. `auth.kharcha.in`, then register `https://auth.kharcha.in/auth/v1/callback`
  as the redirect URI in Google. Also needs a domain of our own.
- **Google app branding** (free, but slow): set the app name and logo on Google's
  OAuth consent screen and submit for brand verification. Google reviews it over
  days and wants a homepage, privacy policy and an owned domain, so it can't land
  within the hackathon.

---

## Verified email for password sign-up
**Pushed Dec 25.** For now, Supabase's "Confirm email" is **off**, so anyone signing
up with email + password is in immediately, without verifying the address.

**Why it was skipped:** Supabase's built-in mailer sends only ~2 emails an hour on
the free plan, which breaks as soon as a few people sign up. And a judge who has to
leave the app for their inbox may not come back. Google sign-in (verified by Google)
and demo mode are the main ways in; the password path is a backup.

**To do it later (~10 min):** connect a custom SMTP sender in Supabase →
Authentication → Emails → SMTP Settings (e.g. a Gmail account with an app password,
~500 emails/day), then turn "Confirm email" back on. The app already handles
confirmation: sign-up shows "Check your inbox…" and `app/auth/callback/route.ts`
completes the sign-in when the link is clicked.
