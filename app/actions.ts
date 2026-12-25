"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { cleanDraft, type DraftReceipt } from "@/lib/receipts";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

// Saves a receipt the user has looked at and confirmed. Runs as the user, so
// RLS decides what can be written; user_id defaults to auth.uid() in SQL.
export async function saveReceipt(draft: DraftReceipt): Promise<SaveResult> {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return { ok: false, error: "Your session expired. Sign in again." };

  const clean = cleanDraft(draft);
  if (clean.total == null) {
    return { ok: false, error: "No total was read from this bill, so it can't be saved yet." };
  }

  const { data: receipt, error } = await supabase
    .from("receipts")
    .insert({
      source: "photo",
      source_type: clean.source_type,
      merchant: clean.merchant,
      receipt_date: clean.date,
      total: clean.total,
      raw: draft,
    })
    .select("id")
    .single();
  if (error || !receipt) {
    console.error("save receipt failed:", error?.message);
    return { ok: false, error: "Couldn't save this receipt. Try again." };
  }

  if (clean.items.length) {
    const { error: itemsError } = await supabase
      .from("line_items")
      .insert(clean.items.map((i) => ({ ...i, receipt_id: receipt.id })));
    if (itemsError) {
      console.error("save items failed:", itemsError.message);
      await supabase.from("receipts").delete().eq("id", receipt.id);
      return { ok: false, error: "Couldn't save this receipt's items. Try again." };
    }
  }

  revalidatePath("/");
  return { ok: true, id: receipt.id };
}
