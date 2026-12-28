import { NextResponse } from "next/server";
import { transliterate } from "@/lib/sarvam/transliterate";
import { currentUserId } from "@/lib/supabase/server";
import { isRomanSearch, isScriptLang, MAX_LANGS, type ScriptLang } from "@/lib/scripts";
import { overLimit } from "@/lib/usage";

// A search typed in English letters → the same word in the scripts the
// user's bills use, so "tamata" finds టమాటా. Nothing is saved.

export const maxDuration = 15;

export async function POST(req: Request) {
  if (!(await currentUserId())) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const langs: ScriptLang[] = Array.isArray(body?.langs) ? [...new Set((body.langs as unknown[]).filter(isScriptLang))].slice(0, MAX_LANGS) : [];
  if (!isRomanSearch(text) || !langs.length) return NextResponse.json({ error: "Send a word in English letters and a script." }, { status: 400 });
  const limited = await overLimit("transliterate", langs.length);
  if (limited) return limited;
  return NextResponse.json({ variants: await transliterate(text, langs) });
}
