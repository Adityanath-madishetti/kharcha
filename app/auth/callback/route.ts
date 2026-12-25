import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Lands here from an email-confirmation link (and, later, Google sign-in):
// swap the one-time code for a session cookie, then go home.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", url.origin));
  }
  return NextResponse.redirect(new URL("/login", url.origin));
}
