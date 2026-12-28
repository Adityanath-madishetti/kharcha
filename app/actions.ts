"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { cleanDraft, type DraftReceipt } from "@/lib/receipts";
import { monthBounds, todayIST } from "@/lib/dates";
import { parseRupees } from "@/lib/budget";
import { cardProblem, cleanCard, MAX_CARDS, MAX_TEXT, type Card } from "@/lib/knowledge";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };
export type SimpleResult = { ok: true } | { ok: false; error: string };

const SOURCES = ["photo", "manual", "voice"] as const;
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

// ── Knows you ────────────────────────────────────────────────────────────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function knowledgeFields(c: Card) {
  return {
    kind: c.kind,
    label: c.label,
    amount: c.amount,
    due_day: c.due_day,
    target_date: c.date,
    category: c.category,
  };
}

// Cleans and checks cards from the browser; returns them or the first problem.
function checkCards(input: unknown[]): { cards: Card[] } | { error: string } {
  const today = todayIST();
  const cards: Card[] = [];
  for (const raw of input) {
    const c = cleanCard(raw);
    if (!c) return { error: "One of these cards isn't complete. Check it and try again." };
    const problem = cardProblem(c, today);
    if (problem) return { error: `${c.label}: ${problem}` };
    cards.push(c);
  }
  return { cards };
}

// Saves cards the user has looked at and confirmed. raw_text keeps what they
// actually wrote, in their own language.
export async function saveKnowledge(input: unknown[], rawText: string): Promise<SimpleResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_CARDS) {
    return { ok: false, error: "Nothing to save." };
  }
  const checked = checkCards(input);
  if ("error" in checked) return { ok: false, error: checked.error };
  const raw = (typeof rawText === "string" ? rawText.trim() : "").slice(0, MAX_TEXT);
  const { error } = await supabase.from("knowledge").insert(
    checked.cards.map((c) => ({ ...knowledgeFields(c), raw_text: raw || c.label, source: "text" })),
  );
  if (error) {
    console.error("save knowledge failed:", error.message);
    return { ok: false, error: "Couldn't save this. Try again." };
  }
  refresh();
  return { ok: true };
}

export async function updateKnowledge(id: string, input: unknown): Promise<SimpleResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Couldn't find that." };
  const checked = checkCards([input]);
  if ("error" in checked) return { ok: false, error: checked.error };
  const { data, error } = await supabase
    .from("knowledge")
    .update(knowledgeFields(checked.cards[0]))
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    console.error("update knowledge failed:", error?.message);
    return { ok: false, error: "Couldn't save your changes. Try again." };
  }
  refresh();
  return { ok: true };
}

export async function deleteKnowledge(id: string): Promise<SimpleResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Couldn't find that." };
  const { error } = await supabase.from("knowledge").delete().eq("id", id);
  if (error) {
    console.error("delete knowledge failed:", error.message);
    return { ok: false, error: "Couldn't remove this. Try again." };
  }
  refresh();
  return { ok: true };
}

// Marks a payment paid for this month. With addToKhata it is also saved as a
// spend (dated today), so "left to spend" stays the same: it moves from
// "still to pay" to "spent". Without it, the user says it's already in the khata.
// A bill Kharcha added for this payment this month is never added twice.
export async function markPaid(id: string, addToKhata: boolean): Promise<SimpleResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Couldn't find that." };
  const { data: row } = await supabase
    .from("knowledge")
    .select("id, kind, label, amount, category, paid_month")
    .eq("id", id)
    .maybeSingle();
  if (!row || row.kind !== "commitment" || row.amount == null) return { ok: false, error: "Couldn't find that payment." };
  const { start: month, next } = monthBounds();
  if (row.paid_month === month) return { ok: true };

  const { error } = await supabase.from("knowledge").update({ paid_month: month }).eq("id", id);
  if (error) {
    console.error("mark paid failed:", error.message);
    return { ok: false, error: "Couldn't mark it paid. Try again." };
  }
  if (addToKhata) {
    const { data: existing } = await supabase
      .from("receipts")
      .select("id")
      .eq("raw->>from_knowledge", id)
      .gte("receipt_date", month)
      .lt("receipt_date", next)
      .limit(1);
    if (!existing?.length) {
      const { error: billError } = await supabase.from("receipts").insert({
        source: "manual",
        merchant: row.label,
        merchant_en: row.label,
        category: row.category ?? "bills",
        receipt_date: todayIST(),
        total: Number(row.amount),
        raw: { from_knowledge: row.id },
      });
      if (billError) {
        console.error("mark paid: add bill failed:", billError.message);
        await supabase.from("knowledge").update({ paid_month: row.paid_month }).eq("id", id);
        return { ok: false, error: "Couldn't add it to your khata. Try again." };
      }
    }
  }
  refresh();
  return { ok: true };
}

// Undo "paid" for this month. A bill Kharcha added for it this month is
// removed too, so the money isn't counted twice; bills the user added
// themselves are never touched.
export async function unmarkPaid(id: string): Promise<SimpleResult> {
  const supabase = await signedIn();
  if (!supabase) return { ok: false, error: EXPIRED };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Couldn't find that." };
  const { start: month, next } = monthBounds();
  const { error } = await supabase.from("knowledge").update({ paid_month: null }).eq("id", id).eq("kind", "commitment");
  if (error) {
    console.error("unmark paid failed:", error.message);
    return { ok: false, error: "Couldn't undo that. Try again." };
  }
  const { error: billError } = await supabase
    .from("receipts")
    .delete()
    .eq("source", "manual")
    .eq("raw->>from_knowledge", id)
    .gte("receipt_date", month)
    .lt("receipt_date", next);
  if (billError) console.error("unmark paid: remove bill failed:", billError.message);
  refresh();
  return { ok: true };
}
