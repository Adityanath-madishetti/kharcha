import { NextResponse } from "next/server";
import { readArrangement } from "@/lib/sarvam/vendor";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";
import { overLimit } from "@/lib/usage";

// How the user describes a delivery arrangement → Sarvam 105B → proposed form
// fields. Nothing is saved; the user edits the form before the check runs.

export const maxDuration = 45;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to check a bill." }, { status: 401 });
  }
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ error: "Say or type how the delivery works first." }, { status: 400 });
  if (text.length > 600) return NextResponse.json({ error: "Keep it short: a sentence or two." }, { status: 413 });
  const limited = await overLimit("note");
  if (limited) return limited;
  try {
    const arrangement = await readArrangement(text);
    if (!arrangement) return NextResponse.json({ error: "Couldn't follow that. Fill the boxes below instead." }, { status: 422 });
    return NextResponse.json({ arrangement });
  } catch (err) {
    console.error("arrangement read failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't read that just now. Fill the boxes below instead." }, { status: 502 });
  }
}
