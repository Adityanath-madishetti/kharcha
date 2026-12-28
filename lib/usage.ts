import "server-only";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Daily usage limits (D47). Every AI feature spends Sarvam credits, and the app
// is public, so each account has generous daily limits per feature and the
// whole app has a daily ceiling. The limits and costs live in the database
// function public.use_quota (supabase/schema.sql), so callers can't change them.

export type Feature = "scan" | "card" | "voice" | "ask" | "plan" | "web" | "note" | "speak" | "translate" | "transliterate";

// What to tell someone who reached a limit: what happened, when it resets, and
// what still works. Mirrors the limits in use_quota.
const REACHED: Record<Feature, string> = {
  scan: "You've scanned 30 bills today, the daily limit for each account while Kharcha is in its hackathon trial. Scanning works again after midnight (India time). You can still type a bill or say it.",
  card: "You've checked 10 monthly cards today, the daily limit for each account during the trial. It works again after midnight (India time).",
  voice: "You've used voice 50 times today, the daily limit for each account during the trial. Voice works again after midnight (India time); typing works as usual.",
  ask: "You've asked 60 questions today, the daily limit for each account during the trial. Ask works again after midnight (India time).",
  plan: "You've sent 40 messages to the Plan chat today, the daily limit for each account during the trial. The chat works again after midnight (India time); the forecast above still works.",
  web: "Today's web lookups for this account are used up (12 a day during the trial).",
  note: "You've reached today's limit for Kharcha reading notes (60 a day during the trial). It works again after midnight (India time).",
  speak: "You've reached today's limit for reading answers aloud. It works again after midnight (India time); the written answer is all there.",
  translate: "You've reached today's limit for translating names. It works again after midnight (India time); the original names are kept.",
  transliterate: "Search in other scripts has reached today's limit. Searching in English letters still finds English names.",
};

const CEILING =
  "Kharcha's AI features have reached today's limit for the whole app, which keeps the hackathon trial within its budget. They work again after midnight (India time). Everything that doesn't use AI, like typing a bill, works as usual.";

export type Spent = { ok: true } | { ok: false; reason: "user" | "global"; message: string };

// Records `units` of a feature for the signed-in user. Call it after the input
// checks pass and before the Sarvam call. If the counter itself fails (database
// trouble), the request goes ahead: a reviewer must never be blocked by it.
export async function spend(feature: Feature, units = 1): Promise<Spent> {
  try {
    const supabase = await supabaseServer();
    const { data, error } = await supabase.rpc("use_quota", { p_feature: feature, p_units: Math.max(1, Math.ceil(units)) });
    if (error) {
      console.error("use_quota failed:", error.message);
      return { ok: true };
    }
    if (data === "ok") return { ok: true };
    const reason = data === "global" ? "global" : "user";
    return { ok: false, reason, message: reason === "global" ? CEILING : REACHED[feature] };
  } catch (err) {
    console.error("use_quota threw:", err instanceof Error ? err.message : err);
    return { ok: true };
  }
}

// The same, as a ready 429 response, or null to go ahead.
export async function overLimit(feature: Feature, units = 1): Promise<NextResponse | null> {
  const r = await spend(feature, units);
  return r.ok ? null : NextResponse.json({ error: r.message, limit: r.reason }, { status: 429 });
}
