import { NextResponse } from "next/server";
import { toEnglish } from "@/lib/sarvam/translate";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";
import { overLimit } from "@/lib/usage";

// "Show in English": names in, English names out, same order. Nothing is
// saved here; the confirm screen keeps both versions until the user saves.

const MAX_TEXTS = 201; // a bill's items (capped at 200) plus the shop name
const MAX_LEN = 200;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to translate." }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const texts = body?.texts;
  if (!Array.isArray(texts) || texts.length > MAX_TEXTS || texts.some((t) => typeof t !== "string")) {
    return NextResponse.json({ error: "Expected { texts: string[] } with at most 201 names." }, { status: 400 });
  }
  const limited = await overLimit("translate", new Set(texts).size || 1);
  if (limited) return limited;
  try {
    const english = await toEnglish(texts.map((t: string) => t.slice(0, MAX_LEN)));
    return NextResponse.json({ english });
  } catch (err) {
    console.error("translate failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't translate right now. Try again." }, { status: 502 });
  }
}
