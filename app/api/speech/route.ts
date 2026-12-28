import { NextResponse } from "next/server";
import { transcribe } from "@/lib/sarvam/stt";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";
import { overLimit } from "@/lib/usage";

// A voice clip in, its text out. Nothing is saved: the text goes back into the
// box it was spoken for, where the user can read and fix it before anything
// else happens.

export const maxDuration = 60;

// 30 s of browser-recorded Opus is ~100–300 KB; 3 MB leaves room for
// uncompressed recorders without letting anyone push large files through.
const MAX_BYTES = 1.5 * 1024 * 1024; // 30 s of speech is well under this

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to use voice." }, { status: 401 });
  }
  // Only this site's pages may send audio here.
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return NextResponse.json({ error: "Send the recording as a file." }, { status: 415 });
  }
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) {
    return NextResponse.json({ error: "No recording came through. Try again." }, { status: 400 });
  }
  if (audio.size > MAX_BYTES) {
    return NextResponse.json({ error: "That recording is too long. Keep it under 30 seconds." }, { status: 413 });
  }
  if (audio.type && !audio.type.startsWith("audio/") && !audio.type.startsWith("video/")) {
    return NextResponse.json({ error: "That isn't a voice recording." }, { status: 415 });
  }
  const limited = await overLimit("voice");
  if (limited) return limited;
  try {
    const name = audio instanceof File && audio.name ? audio.name : "note.webm";
    const { text, language } = await transcribe(audio, name);
    if (!text) {
      return NextResponse.json({ error: "Couldn't hear any words. Try again a little closer to the mic." }, { status: 422 });
    }
    return NextResponse.json({ text, language });
  } catch (err) {
    console.error("speech failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't turn that into text just now. Try again, or type it." }, { status: 502 });
  }
}
