import { NextResponse } from "next/server";
import { extractReceipt } from "@/lib/sarvam/docai";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";

// Upload → Sarvam Doc AI (sarvam-vision-v1) → typed receipt draft.
// Nothing is saved here: the client shows a confirm-and-correct screen first.

export const maxDuration = 60;

const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
// Vercel caps request bodies at 4.5 MB; the client downscales photos before upload.
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  // Signed-in users only: every call spends Sarvam credits.
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to scan receipts." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected a multipart form with a file." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
  }
  if (!ACCEPTED.has(file.type)) {
    return NextResponse.json(
      { error: "Upload a photo (JPEG, PNG, WebP) or a PDF." },
      { status: 415 },
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "That file is too large (max 4 MB)." }, { status: 413 });
  }

  try {
    const outcome = await extractReceipt(new Uint8Array(await file.arrayBuffer()), {
      filename: file.name || "receipt.jpg",
      contentType: file.type,
    });
    return NextResponse.json({
      receipt: outcome.receipt,
      jobId: outcome.jobId,
      status: outcome.status,
      elapsedMs: outcome.elapsedMs,
    });
  } catch (err) {
    console.error("receipt parse failed:", safeErrorMessage(err));
    return NextResponse.json(
      { error: "Couldn't read that image. Try a sharper, well-lit photo." },
      { status: 502 },
    );
  }
}
