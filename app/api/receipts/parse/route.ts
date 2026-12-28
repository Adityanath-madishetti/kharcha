import { NextResponse } from "next/server";
import { extractReceipt } from "@/lib/sarvam/docai";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { currentUserId } from "@/lib/supabase/server";
import { overLimit } from "@/lib/usage";
import { checkUpload } from "@/lib/file-check";

// Upload → Sarvam Doc AI (sarvam-vision-v1) → typed receipt draft.
// Nothing is saved here: the client shows a confirm-and-correct screen first.

export const maxDuration = 60;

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
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "That file is too large (max 4 MB)." }, { status: 413 });
  }

  // The real type from the bytes; a PDF may have at most 2 pages (Doc AI bills per page).
  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = checkUpload(bytes, 2);
  if ("error" in checked) return NextResponse.json({ error: checked.error, reason: checked.reason }, { status: checked.status });
  const limited = await overLimit("scan");
  if (limited) return limited;

  try {
    const outcome = await extractReceipt(bytes, {
      filename: file.name || "receipt.jpg",
      contentType: checked.type,
      timeoutMs: 50_000, // ends before the 60 s function limit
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
