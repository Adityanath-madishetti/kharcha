import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { summarize, type KnowledgeRow } from "@/lib/knowledge";

// Reads the knowledge table for the home screen and the Knows tab.

const COLS = "id, kind, label, raw_text, amount, due_day, target_date, category, paid_month, created_at";

export async function loadKnowledge(today = todayIST()) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("knowledge")
    .select(COLS)
    .eq("active", true)
    .order("created_at", { ascending: true })
    .limit(200)
    .returns<KnowledgeRow[]>();
  if (error) console.error("load knowledge failed:", error.message);
  const rows = (data ?? []).map((r) => ({ ...r, amount: r.amount == null ? null : Number(r.amount) }));
  return { rows, ...summarize(rows, today), failed: !!error };
}
