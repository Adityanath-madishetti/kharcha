import { NextResponse } from "next/server";
import { dictateExpense } from "@/lib/sarvam/dictate";
import { safeErrorMessage } from "@/lib/sarvam/client";
import { supabaseServer, currentUserId } from "@/lib/supabase/server";
import { spokenDraft } from "@/lib/spoken";
import { todayIST } from "@/lib/dates";
import { overLimit } from "@/lib/usage";

// "Say it": a spoken expense → Sarvam Dictate (dictate-v1) → a draft bill.
// Nothing is saved here. The draft opens on the confirm-and-correct screen,
// with what was heard shown above it, exactly like a scanned bill.

export const maxDuration = 60;

// 30 s of browser-recorded Opus is ~100–300 KB; 3 MB leaves room for
// uncompressed recorders without letting anyone push large files through.
const MAX_BYTES = 1.5 * 1024 * 1024; // 30 s of speech is well under this

// The shops this person has paid most often, so Dictate spells them their way.
async function knownShops(userId: string): Promise<string[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("receipts")
    .select("merchant")
    .eq("user_id", userId)
    .not("merchant", "is", null)
    .order("created_at", { ascending: false })
    .limit(200);
  const count = new Map<string, number>();
  for (const r of data ?? []) {
    const m = typeof r.merchant === "string" ? r.merchant.trim() : "";
    if (m && m.length <= 60) count.set(m, (count.get(m) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([m]) => m);
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) {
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
    const shops = await knownShops(userId).catch(() => []);
    const name = audio instanceof File && audio.name ? audio.name : "expense.webm";
    const { heard, language, output } = await dictateExpense(audio, name, shops);
    if (!heard) {
      return NextResponse.json({ error: "Couldn't hear any words. Try again a little closer to the mic." }, { status: 422 });
    }
    const result = spokenDraft(output, heard, todayIST());
    if (!result) {
      return NextResponse.json(
        { error: "Heard you, but couldn't find a price or a shop in it. Try again, or type it.", heard, language },
        { status: 422 },
      );
    }
    return NextResponse.json({ receipt: result.draft, heard, language, dropped: result.dropped });
  } catch (err) {
    console.error("spoken expense failed:", safeErrorMessage(err));
    return NextResponse.json({ error: "Couldn't hear that just now. Try again, or type it." }, { status: 502 });
  }
}
