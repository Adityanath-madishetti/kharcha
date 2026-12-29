import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/supabase/server";
import { loadAnalysis } from "@/lib/analysis-data";
import { ANSWER_LANGUAGES, type AnswerLanguage } from "@/lib/ask";
import { noteIn, writeNote } from "@/lib/sarvam/analysis";
import { currentLang } from "@/lib/i18n/server";
import { overLimit } from "@/lib/usage";

// The Analysis tab's note. The page renders the figures straight away; this
// works the findings out again on the server (the browser sends nothing but a
// language and which month) and has Sarvam 105B word the one that matters. Saves nothing.

export const maxDuration = 30;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to see your analysis." }, { status: 401 });
  }
  const body = req.headers.get("content-type")?.toLowerCase().startsWith("application/json") ? await req.json().catch(() => null) : null;
  // English always; the note is also shown in the language picked on this
  // device (D43), rewritten from the checked English so both say the same (D48).
  const lang: AnswerLanguage = ANSWER_LANGUAGES.includes(body?.lang) ? body.lang : "en-IN";
  const picked = await currentLang();
  const second: AnswerLanguage | null = picked !== lang ? picked : null;

  const { findings, failed } = await loadAnalysis(body?.month === "last" ? "last" : "this");
  if (failed) return NextResponse.json({ error: "Couldn't read your bills just now. Try again in a moment." }, { status: 503 });
  const limited = await overLimit("note", second ? 2 : 1);
  if (limited) return limited;
  const note = await writeNote(findings, lang);
  // A quiet month has no call at all; otherwise the English note (105B's, or
  // the plain sentence when that failed) is rewritten, and must keep its figures.
  const other = second && !note.quiet ? await noteIn(note.text, second) : null;
  const also = other && second ? { text: other, lang: second } : null;
  return NextResponse.json({ ...note, lang: note.fromModel ? lang : "en-IN", also });
}
