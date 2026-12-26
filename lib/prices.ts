import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { effectiveDate, todayIST } from "@/lib/dates";
import { latestOvercharge, type DatedLine, type Purchase } from "@/lib/pricing";

// Reads for price memory. Every price shown comes from the user's own saved
// line items (RLS limits these queries to their rows).

type Row = {
  normalized_name: string | null;
  description: string;
  description_en: string | null;
  amount: number | null;
  quantity: string | null;
  receipt_id: string;
  receipts: { merchant: string | null; merchant_en: string | null; receipt_date: string | null; created_at: string } | null;
};

const COLS =
  "normalized_name, description, description_en, amount, quantity, receipt_id, receipts(merchant, merchant_en, receipt_date, created_at)";

const shopOf = (r: Row) => r.receipts?.merchant_en || r.receipts?.merchant || null;

// Past purchases for each key, optionally leaving out the bill being edited.
export async function purchasesFor(keys: string[], excludeReceiptId?: string): Promise<Map<string, Purchase[]>> {
  const out = new Map<string, Purchase[]>();
  if (!keys.length) return out;
  const supabase = await supabaseServer();
  let q = supabase.from("line_items").select(COLS).in("normalized_name", keys).not("amount", "is", null).limit(2000);
  if (excludeReceiptId) q = q.neq("receipt_id", excludeReceiptId);
  const { data, error } = await q.returns<Row[]>();
  if (error) throw new Error(`price history: ${error.message}`);
  for (const r of data ?? []) {
    if (!r.normalized_name) continue;
    const list = out.get(r.normalized_name) ?? [];
    list.push({ amount: r.amount == null ? null : Number(r.amount), quantity: r.quantity, shop: shopOf(r) });
    out.set(r.normalized_name, list);
  }
  return out;
}

// The home screen's price note: the newest overcharge in the last two weeks.
export async function loadOvercharge(today = todayIST()) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("line_items")
    .select(COLS)
    .not("normalized_name", "is", null)
    .not("amount", "is", null)
    .order("id")
    .limit(3000)
    .returns<Row[]>();
  if (error || !data) return null; // a price note is a nicety: never break home over it
  const lines: DatedLine[] = data
    .filter((r) => r.receipts)
    .map((r) => ({
      key: r.normalized_name,
      name: r.description_en || r.description,
      amount: r.amount == null ? null : Number(r.amount),
      quantity: r.quantity,
      shop: shopOf(r),
      receiptId: r.receipt_id,
      date: effectiveDate(r.receipts!.receipt_date, r.receipts!.created_at),
      createdAt: r.receipts!.created_at,
    }));
  return latestOvercharge(lines, today);
}
