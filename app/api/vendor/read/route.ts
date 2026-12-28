import { NextResponse } from "next/server";
import { extractMonthly } from "@/lib/sarvam/docai";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";
import { overLimit } from "@/lib/usage";
import { checkUpload } from "@/lib/file-check";

// A monthly vendor card photo → Sarvam Doc AI (sarvam-vision-v1) → the per-day
// marks, rate and amount billed. Nothing is saved; lib/vendor.ts does the check
// in the browser against the arrangement the user confirmed.

export const maxDuration = 60;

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
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "That file is too large (max 4 MB)." }, { status: 413 });
  }
  // The real type from the bytes; a PDF may have one page only (advanced mode costs ₹2.50 a page).
  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkUpload(bytes, 1);
  if ("error" in checked) return NextResponse.json({ error: checked.error, reason: checked.reason }, { status: checked.status });
  const limited = await overLimit("card");
  if (limited) return limited;
  try {
    const r = await extractMonthly(bytes, { filename: file.name || "card.jpg", contentType: checked.type, timeoutMs: 50_000 });
    return NextResponse.json({ card: r.card, elapsedMs: r.elapsedMs });
  } catch (err) {
    console.error("vendor card read failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't read that card. Try a sharper, well-lit photo." }, { status: 502 });
  }
}
