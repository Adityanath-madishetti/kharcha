import { NextResponse } from "next/server";
import { extractMonthly } from "@/lib/sarvam/docai";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";

// A monthly vendor card photo → Sarvam Doc AI (sarvam-vision-v1) → the per-day
// marks, rate and amount billed. Nothing is saved; lib/vendor.ts does the check
// in the browser against the arrangement the user confirmed.

export const maxDuration = 60;

const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to check a bill." }, { status: 401 });
  }
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No photo came through. Try again." }, { status: 400 });
  }
  if (!ACCEPTED.has(file.type)) {
    return NextResponse.json({ error: "Upload a photo (JPEG, PNG, WebP) or a PDF." }, { status: 415 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "That file is too large (max 4 MB)." }, { status: 413 });
  }
  try {
    const r = await extractMonthly(new Uint8Array(await file.arrayBuffer()), { filename: file.name || "card.jpg", contentType: file.type });
    return NextResponse.json({ card: r.card, elapsedMs: r.elapsedMs });
  } catch (err) {
    console.error("vendor card read failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't read that card. Try a sharper, well-lit photo." }, { status: 502 });
  }
}
