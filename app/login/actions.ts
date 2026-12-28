"use server";

import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { DEMO_LANG, LANG_COOKIE } from "@/lib/i18n/languages";
import { supabaseServer } from "@/lib/supabase/server";
import { applyDemoSeed, clearOwnData } from "@/lib/demo-apply";
import { todayIST } from "@/lib/dates";

export type AuthState = { error?: string; notice?: string };

function readForm(form: FormData) {
  return {
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  };
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const { email, password } = readForm(form);
  if (!email || !password) return { error: "Enter your email and password." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don't match an account." };
  redirect("/");
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const { email, password } = readForm(form);
  if (!email || !password) return { error: "Enter your email and a password." };
  if (password.length < 8) return { error: "Use at least 8 characters for the password." };
  const supabase = await supabaseServer();
  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: error.message };
  // With email confirmation on, there's no session until the link is clicked.
  if (!data.session) return { notice: "Check your inbox for a link to finish signing up." };
  redirect("/");
}

// Google sign-in: Supabase builds the Google URL (with a PKCE verifier kept in
// a cookie), Google sends the user back to Supabase, and Supabase sends them to
// /auth/callback with a one-time code. The return address is fixed to this
// app's own origin, so it can't be pointed elsewhere.
export async function signInWithGoogle() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const origin = h.get("origin") ?? (host ? `${proto}://${host}` : "");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) {
    console.error("google sign-in start failed:", error?.message);
    redirect("/login?error=google");
  }
  redirect(data.url);
}

// Demo mode: a guest account (Supabase anonymous sign-in) filled with the
// sample data, so a visitor sees a lived-in khata with no sign-up. Each guest
// gets a private copy; RLS keeps guests apart from each other and from real users.
export async function tryDemo() {
  const supabase = await supabaseServer();
  const { data: current } = await supabase.auth.getClaims();
  if (current?.claims?.sub) redirect("/");
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    console.error("demo sign-in failed:", error?.message);
    redirect("/login?error=demo");
  }
  try {
    await applyDemoSeed(supabase, todayIST());
  } catch (e) {
    console.error("demo seed failed:", (e as Error).message);
    await clearOwnData(supabase, data.user.id);
    await supabase.auth.signOut();
    redirect("/login?error=demo");
  }
  // The sample khata shows Telugu beside English (D25), unless this device
  // already picked a language. The header chip changes it in one tap.
  const jar = await cookies();
  if (!jar.get(LANG_COOKIE)) {
    jar.set(LANG_COOKIE, DEMO_LANG, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await supabaseServer();
  // A guest's sample copy has no further use once they leave.
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.is_anonymous && data.claims.sub) await clearOwnData(supabase, data.claims.sub);
  await supabase.auth.signOut();
  redirect("/login");
}
