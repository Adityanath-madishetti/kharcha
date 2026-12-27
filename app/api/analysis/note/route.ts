import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/supabase/server";
import { loadAnalysis } from "@/lib/analysis-data";
import { ANSWER_LANGUAGES, type AnswerLanguage } from "@/lib/ask";
import { writeNote } from "@/lib/sarvam/analysis";

// The Analysis tab's note. The page renders the figures straight away; this
// works the findings out again on the server (the browser sends nothing but a
// language and which month) and has Sarvam 105B word the one that matters. Saves nothing.

export const maxDuration = 30;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to see your analysis." }, { status: 401 });
  }
  const body = req.headers.get("content-type")?.toLowerCase().startsWith("application/json") ? await req.json().catch(() => null) : null;
  const lang: AnswerLanguage = ANSWER_LANGUAGES.includes(body?.lang) ? body.lang : "en-IN";

  const { findings, failed } = await loadAnalysis(body?.month === "last" ? "last" : "this");
  if (failed) return NextResponse.json({ error: "Couldn't read your bills just now. Try again in a moment." }, { status: 503 });
  const note = await writeNote(findings, lang);
  return NextResponse.json({ ...note, lang: note.fromModel ? lang : "en-IN" });
}
