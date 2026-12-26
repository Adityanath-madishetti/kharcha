import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Lands here from Google sign-in (and email-confirmation links): swap the
// one-time code for a session cookie, then go home. Always redirects to this
// app's own pages, never to a URL taken from the query string.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", url.origin));
    console.error("auth callback exchange failed:", error.message);
  }
  // No code: the user cancelled at Google, or Google/Supabase returned an error.
  const reason = url.searchParams.get("error") === "access_denied" ? "cancelled" : "google";
  return NextResponse.redirect(new URL(`/login?error=${reason}`, url.origin));
}
