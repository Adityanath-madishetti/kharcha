# Skipped plans

Enhancements the builder chose to postpone. These are **not core functionality**:
the product works without them, and each is a candidate for after the core is done.

**Only the builder adds entries here.** Claude records an item only when the builder
explicitly pushes it to later; Claude never decides on its own that something
belongs in this file. Newest first.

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
