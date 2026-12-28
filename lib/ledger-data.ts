import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { effectiveDate } from "@/lib/dates";
import { addDays } from "@/lib/rehearse";
import type { LBill } from "@/lib/ledger";

// The user's bills with their line items, for the planner's read tools. RLS
// limits the query to the signed-in user's rows. Loaded only when a tool needs it.

type Row = {
  id: string;
  receipt_date: string | null;
  created_at: string;
  total: number;
  category: string | null;
  merchant: string | null;
  merchant_en: string | null;
  source: string;
  line_items: { position: number; description: string; description_en: string | null; normalized_name: string | null; quantity: string | null; unit_price: number | null; amount: number | null; category: string | null }[];
};

export async function loadLedger(today: string, days = 400): Promise<LBill[]> {
  const supabase = await supabaseServer();
  const from = addDays(today, -days);
  const { data, error } = await supabase
    .from("receipts")
    .select("id, receipt_date, created_at, total, category, merchant, merchant_en, source, line_items(position, description, description_en, normalized_name, quantity, unit_price, amount, category)")
    .or(`receipt_date.gte.${from},and(receipt_date.is.null,created_at.gte.${from}T00:00:00+05:30)`)
    .order("receipt_date", { ascending: false, nullsFirst: false })
    .limit(2000)
    .returns<Row[]>();
  if (error) throw new Error(`ledger: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    date: effectiveDate(r.receipt_date, r.created_at),
    shop: (r.merchant_en || r.merchant)?.trim() || null,
    shopOriginal: r.merchant?.trim() || null,
    total: Number(r.total) || 0,
    category: r.category,
    source: r.source,
    items: [...(r.line_items ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((i) => ({
        name: (i.description_en || i.description).trim(),
        original: i.description,
        key: i.normalized_name,
        quantity: i.quantity,
        unitPrice: i.unit_price == null ? null : Number(i.unit_price),
        amount: i.amount == null ? null : Number(i.amount),
        category: i.category,
      })),
  }));
}
