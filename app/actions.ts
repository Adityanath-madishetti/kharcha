"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { cleanDraft, type DraftReceipt } from "@/lib/receipts";
import { monthBounds } from "@/lib/dates";
import { parseRupees } from "@/lib/budget";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };
export type SimpleResult = { ok: true } | { ok: false; error: string };

const SOURCES = ["photo", "manual"] as const;
type Source = (typeof SOURCES)[number];

const EXPIRED = "Your session expired. Sign in again.";

async function signedIn() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getClaims();
  return auth?.claims?.sub ? supabase : null;
}

function refresh() {
  revalidatePath("/", "layout");
}

// Saves a receipt the user has looked at and confirmed. Runs as the user, so
// RLS decides what can be written; user_id defaults to auth.uid() in SQL.
export async function saveReceipt(draft: DraftReceipt, source: Source = "photo"): Promise<SaveResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };

  const clean = cleanDraft(draft);
  if (clean.total == null) return { ok: false, error: "Add the bill total before saving." };

  const { data: receipt, error } = await supabase
    .from("receipts")
    .insert({
      source: SOURCES.includes(source) ? source : "photo",
      source_type: clean.source_type,
      merchant: clean.merchant,
      merchant_en: clean.merchant_en,
      category: clean.category,
      receipt_date: clean.date,
      total: clean.total,
      raw: draft,
    })
    .select("id")
    .single();
  if (error || !receipt) {
    console.error("save receipt failed:", error?.message);
    return { ok: false, error: "Couldn't save this. Try again." };
  }

  if (clean.items.length) {
    const { error: itemsError } = await supabase
      .from("line_items")
      .insert(clean.items.map((i) => ({ ...i, receipt_id: receipt.id })));
    if (itemsError) {
      console.error("save items failed:", itemsError.message);
      await supabase.from("receipts").delete().eq("id", receipt.id);
      return { ok: false, error: "Couldn't save this bill's items. Try again." };
    }
  }

  refresh();
  return { ok: true, id: receipt.id };
}

// Replaces a saved receipt's fields and items with the edited version.
export async function updateReceipt(id: string, draft: DraftReceipt): Promise<SaveResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };

  const clean = cleanDraft(draft);
  if (clean.total == null) return { ok: false, error: "Add the bill total before saving." };

  const { data: updated, error } = await supabase
    .from("receipts")
    .update({
      merchant: clean.merchant,
      merchant_en: clean.merchant_en,
      category: clean.category,
      receipt_date: clean.date,
      total: clean.total,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !updated) {
    console.error("update receipt failed:", error?.message);
    return { ok: false, error: "Couldn't save your changes. Try again." };
  }

  const { error: delError } = await supabase.from("line_items").delete().eq("receipt_id", id);
  if (delError) {
    console.error("replace items failed:", delError.message);
    return { ok: false, error: "Couldn't save the item changes. Try again." };
  }
  if (clean.items.length) {
    const { error: insError } = await supabase
      .from("line_items")
      .insert(clean.items.map((i) => ({ ...i, receipt_id: id, is_corrected: true })));
    if (insError) {
      console.error("reinsert items failed:", insError.message);
      return { ok: false, error: "Couldn't save the item changes. Try again." };
    }
  }

  refresh();
  return { ok: true, id };
}

export async function deleteReceipt(id: string): Promise<SimpleResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };
  // line_items go with it (on delete cascade).
  const { error } = await supabase.from("receipts").delete().eq("id", id);
  if (error) {
    console.error("delete receipt failed:", error.message);
    return { ok: false, error: "Couldn't delete this bill. Try again." };
  }
  refresh();
  return { ok: true };
}

export type BudgetState = { error?: string };

// One budget per month; setting it again replaces it.
export async function setBudget(_: BudgetState, form: FormData): Promise<BudgetState> {
  const supabase = await signedIn();
  if (!supabase) return { error: EXPIRED };
  const amount = parseRupees(String(form.get("amount") ?? ""));
  if (amount == null || amount <= 0 || amount > 1e9) {
    return { error: "Enter an amount in rupees, like 30000." };
  }
  const { error } = await supabase
    .from("budgets")
    .upsert({ month: monthBounds().start, amount: Math.round(amount) }, { onConflict: "user_id,month", defaultToNull: false });
  if (error) {
    console.error("set budget failed:", error.message);
    return { error: "Couldn't save the budget. Try again." };
  }
  refresh();
  return {};
}
