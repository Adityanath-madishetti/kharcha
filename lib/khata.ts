import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { effectiveDate, monthBounds, todayIST } from "@/lib/dates";

// Reads for the home screen. Every number shown comes from these queries.

export type ReceiptRow = {
  id: string;
  source: string;
  source_type: string | null;
  merchant: string | null;
  merchant_en: string | null;
  receipt_date: string | null;
  total: number;
  created_at: string;
  line_items: { count: number }[];
};

const RECEIPT_COLS = "id, source, source_type, merchant, merchant_en, receipt_date, total, created_at, line_items(count)";

export async function loadHome() {
  const supabase = await supabaseServer();
  const today = todayIST();
  const m = monthBounds(today);

  const [budgetRes, monthRes, recentRes] = await Promise.all([
    supabase.from("budgets").select("amount").eq("month", m.start).maybeSingle(),
    // This month's bills: by the date on the bill, or the save date when the bill had none.
    supabase
      .from("receipts")
      .select("total")
      .or(
        `and(receipt_date.gte.${m.start},receipt_date.lt.${m.next}),` +
          `and(receipt_date.is.null,created_at.gte.${m.start}T00:00:00+05:30,created_at.lt.${m.next}T00:00:00+05:30)`,
      ),
    supabase.from("receipts").select(RECEIPT_COLS).order("created_at", { ascending: false }).limit(5).returns<ReceiptRow[]>(),
  ]);

  const budget = budgetRes.data ? Number(budgetRes.data.amount) : null;
  const spent = round2((monthRes.data ?? []).reduce((s, r) => s + Number(r.total), 0));
  const left = budget == null ? null : round2(budget - spent);
  const perDay = left == null || left <= 0 ? null : Math.floor(left / m.daysLeft);

  return {
    today,
    month: m,
    budget,
    spent,
    left,
    perDay,
    recent: recentRes.data ?? [],
  };
}

export async function loadAllReceipts(limit = 300) {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("receipts")
    .select(`${RECEIPT_COLS.replace("line_items(count)", "line_items(description, description_en)")}`)
    .order("receipt_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<(Omit<ReceiptRow, "line_items"> & { line_items: { description: string; description_en: string | null }[] })[]>();
  return (data ?? []).map((r) => ({ ...r, day: effectiveDate(r.receipt_date, r.created_at) }));
}

export async function loadReceipt(id: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("receipts")
    .select(
      "id, source, source_type, merchant, merchant_en, receipt_date, total, created_at, line_items(id, position, description, description_en, quantity, unit_price, amount, category)",
    )
    .eq("id", id)
    .order("position", { referencedTable: "line_items" })
    .maybeSingle();
  return data;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
