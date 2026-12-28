import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/supabase/server";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { MAX_SPEAK, speak } from "@/lib/sarvam/tts";
import { ANSWER_LANGUAGES, type AnswerLanguage } from "@/lib/ask";
import { overLimit } from "@/lib/usage";

// Text in, Bulbul audio out (base64 WAV). Used to read Ask's answer aloud.

export const maxDuration = 30;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Send JSON." }, { status: 415 });
  }
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.replace(/\s+/g, " ").trim() : "";
  const lang = body?.lang as AnswerLanguage;
  if (!text || text.length > MAX_SPEAK) return NextResponse.json({ error: "Nothing to read out." }, { status: 400 });
  if (!(ANSWER_LANGUAGES as readonly string[]).includes(lang)) return NextResponse.json({ error: "Unknown language." }, { status: 400 });
  const limited = await overLimit("speak", text.length);
  if (limited) return limited;
  try {
    const audio = await speak(text, lang);
    if (!audio) return NextResponse.json({ error: "Kharcha can't speak this language yet." }, { status: 422 });
    return NextResponse.json({ audio });
  } catch (err) {
    console.error("speak failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't read the answer out just now." }, { status: 502 });
  }
}
