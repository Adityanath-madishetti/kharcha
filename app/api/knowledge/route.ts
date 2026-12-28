import { NextResponse } from "next/server";
import { parseKnowledge } from "@/lib/sarvam/chat";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { MAX_TEXT } from "@/lib/knowledge";
import { overLimit } from "@/lib/usage";

// "Kharcha should know…": a note in any language in, proposed cards out.
// Nothing is saved here; the user confirms each card first (saveKnowledge).

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to tell Kharcha things." }, { status: 401 });
  }
  // JSON only: a form or text/plain post from another site is refused outright.
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Send JSON." }, { status: 415 });
  }
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.replace(/\s+/g, " ").trim() : "";
  if (!text) return NextResponse.json({ error: "Write something for Kharcha to remember." }, { status: 400 });
  if (text.length > MAX_TEXT) {
    return NextResponse.json({ error: `Keep it under ${MAX_TEXT} characters, or split it into two notes.` }, { status: 400 });
  }
  const limited = await overLimit("note");
  if (limited) return limited;
  try {
    const { cards } = await parseKnowledge(text, todayIST());
    return NextResponse.json({ text, cards });
  } catch (err) {
    console.error("knowledge parse failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Kharcha couldn't read that just now. Try again in a moment." }, { status: 502 });
  }
}
