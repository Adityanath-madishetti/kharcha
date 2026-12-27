import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { effectiveDate, monthBounds, todayIST } from "@/lib/dates";
import { loadKnowledge } from "@/lib/knows";
import { analyse, type AItem, type AnalysisInput, type AReceipt, type Findings } from "@/lib/analysis";

// Reads everything the Analysis tab needs and runs lib/analysis.ts over it.
// RLS limits every query to the signed-in user's rows.

type ItemRow = { normalized_name: string | null; description: string; description_en: string | null; amount: number | null; quantity: string | null; category: string | null };
type ReceiptRow = {
  id: string;
  source: string;
  category: string | null;
  merchant: string | null;
  merchant_en: string | null;
  receipt_date: string | null;
  created_at: string;
  total: number;
  from_knowledge: string | null;
  line_items: ItemRow[];
};
type HistoryRow = ItemRow & {
  receipt_id: string;
  receipts: { merchant: string | null; merchant_en: string | null; receipt_date: string | null; created_at: string } | null;
};

const ITEM_COLS = "normalized_name, description, description_en, amount, quantity, category";
const RECEIPT_COLS = `id, source, category, merchant, merchant_en, receipt_date, created_at, total, from_knowledge:raw->>from_knowledge, line_items(${ITEM_COLS})`;

const toItem = (i: ItemRow): AItem => ({
  key: i.normalized_name,
  name: i.description_en || i.description,
  amount: i.amount == null ? null : Number(i.amount),
  quantity: i.quantity,
  category: i.category,
});

function lastDayBefore(start: string) {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

function prevMonthStart(start: string) {
  const [y, m] = start.split("-").map(Number);
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
}

export type AnalysisLoad = { findings: Findings; failed: boolean; view: AnalysisView };
export type AnalysisView = "this" | "last";

// "last" shows last month as finished: analysed as of its last day, with no
// forecast, and nothing counted as still to pay (that money is in its bills
// or it isn't).
export async function loadAnalysis(view: AnalysisView = "this", now = todayIST()): Promise<AnalysisLoad> {
  const supabase = await supabaseServer();
  const today = view === "last" ? lastDayBefore(monthBounds(now).start) : now;
  const m = monthBounds(today);
  const from = prevMonthStart(m.start);

  const [budgetRes, receiptsRes, historyRes, k] = await Promise.all([
    supabase.from("budgets").select("amount").eq("month", m.start).maybeSingle(),
    // Last month and this month, by the date on the bill, or the save date when it had none.
    supabase
      .from("receipts")
      .select(RECEIPT_COLS)
      .or(
        `and(receipt_date.gte.${from},receipt_date.lt.${m.next}),` +
          `and(receipt_date.is.null,created_at.gte.${from}T00:00:00+05:30,created_at.lt.${m.next}T00:00:00+05:30)`,
      )
      .limit(2000)
      .returns<ReceiptRow[]>(),
    // Older priced lines, for "paid more than usual".
    supabase
      .from("line_items")
      .select(`${ITEM_COLS}, receipt_id, receipts(merchant, merchant_en, receipt_date, created_at)`)
      .not("normalized_name", "is", null)
      .not("amount", "is", null)
      .order("id")
      .limit(3000)
      .returns<HistoryRow[]>(),
    loadKnowledge(today),
  ]);

  const failed = !!(budgetRes.error || receiptsRes.error || k.failed);
  if (receiptsRes.error) console.error("analysis: receipts failed:", receiptsRes.error.message);
  if (historyRes.error) console.error("analysis: history failed:", historyRes.error.message);

  const receipts: AReceipt[] = (receiptsRes.data ?? []).map((r) => ({
    id: r.id,
    date: effectiveDate(r.receipt_date, r.created_at),
    createdAt: r.created_at,
    total: Number(r.total) || 0,
    category: r.category,
    merchant: r.merchant_en || r.merchant,
    source: r.source,
    fromKnowledge: !!r.from_knowledge,
    items: (r.line_items ?? []).map(toItem),
  }));

  // History: every other bill's priced lines, grouped back into bills.
  const seen = new Set(receipts.map((r) => r.id));
  const byReceipt = new Map<string, AReceipt>();
  for (const row of historyRes.data ?? []) {
    if (seen.has(row.receipt_id) || !row.receipts) continue;
    let r = byReceipt.get(row.receipt_id);
    if (!r) {
      r = {
        id: row.receipt_id,
        date: effectiveDate(row.receipts.receipt_date, row.receipts.created_at),
        createdAt: row.receipts.created_at,
        total: 0,
        category: null,
        merchant: row.receipts.merchant_en || row.receipts.merchant,
        source: "history",
        fromKnowledge: false,
        items: [],
      };
      byReceipt.set(row.receipt_id, r);
    }
    r.items.push(toItem(row));
  }

  const input: AnalysisInput = {
    today,
    budget: budgetRes.data ? Number(budgetRes.data.amount) : null,
    committed: view === "last" ? 0 : k.committed,
    setAside: k.setAside,
    goalLabel: (() => {
      const counting = k.goals.filter((g) => g.counts && g.perMonth);
      return counting.length === 1 ? counting[0].label : null;
    })(),
    closed: view === "last",
    targets: k.rows
      .filter((r) => r.kind === "target" && r.amount != null && r.category)
      .map((r) => ({ id: r.id, label: r.label ?? r.raw_text, category: r.category!, amount: Number(r.amount) })),
    receipts,
    history: [...byReceipt.values()],
  };
  return { findings: analyse(input), failed, view };
}
