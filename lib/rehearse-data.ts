import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { effectiveDate, monthBounds, todayIST } from "@/lib/dates";
import { loadKnowledge } from "@/lib/knows";
import { spendByCategory } from "@/lib/categories";
import { addDays, defaultMonth, HISTORY_DAYS, nextMonth, type RBill } from "@/lib/rehearse";
import type { KnowledgeRow } from "@/lib/knowledge";

// Reads what the Plan tab rehearses from: the last three months of bills, this
// month so far, the Knows-you cards and the budget. RLS limits every query to
// the signed-in user's rows.

type Row = {
  receipt_date: string | null;
  created_at: string;
  total: number;
  category: string | null;
  merchant: string | null;
  merchant_en: string | null;
  from_knowledge: string | null;
  line_items: { amount: number | null; category: string | null }[];
};

export type PastMonth = { month: string; total: number; byCategory: { key: string; amount: number }[] };

export type PlanContext = {
  today: string;
  month: string;
  months: string[]; // the months the user can rehearse: this one (unless it's over) and next
  budget: number | null;
  budgetFrom: string | null; // the month the budget was set for, when it isn't this one
  bills: RBill[];
  knowledge: KnowledgeRow[];
  past: PastMonth[]; // up to three months before this one, then this month so far
  failed: boolean;
};

function monthsBack(month: string, n: number) {
  let [y, m] = month.split("-").map(Number);
  m -= n;
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, "0")}-01`;
}

export function planMonths(today: string) {
  const m = monthBounds(today);
  return m.daysLeft > 1 ? [m.start, m.next] : [m.next];
}

export async function loadPlanContext(wanted?: string | null, today = todayIST()): Promise<PlanContext> {
  const supabase = await supabaseServer();
  const months = planMonths(today);
  const month = wanted && months.includes(wanted) ? wanted : months.includes(defaultMonth(today)) ? defaultMonth(today) : months[0];
  const thisMonth = monthBounds(today).start;
  const from = [addDays(today, -HISTORY_DAYS - 1), monthsBack(thisMonth, 3)].sort()[0];

  const [budgetRes, billsRes, k] = await Promise.all([
    // The month's own budget, else the latest one set before it.
    supabase.from("budgets").select("month, amount").lte("month", month).order("month", { ascending: false }).limit(1).maybeSingle(),
    supabase
      .from("receipts")
      .select("receipt_date, created_at, total, category, merchant, merchant_en, from_knowledge:raw->>from_knowledge, line_items(amount, category)")
      .or(`receipt_date.gte.${from},and(receipt_date.is.null,created_at.gte.${from}T00:00:00+05:30)`)
      .limit(3000)
      .returns<Row[]>(),
    loadKnowledge(today),
  ]);
  if (billsRes.error) console.error("plan: bills failed:", billsRes.error.message);

  const bills: RBill[] = (billsRes.data ?? []).map((r) => ({
    date: effectiveDate(r.receipt_date, r.created_at),
    total: Number(r.total) || 0,
    category: r.category,
    merchant: (r.merchant_en || r.merchant)?.trim() || null,
    fromKnowledge: !!r.from_knowledge,
    items: (r.line_items ?? []).map((i) => ({ amount: i.amount == null ? null : Number(i.amount), category: i.category })),
  }));

  const past: PastMonth[] = [];
  for (let i = 3; i >= 0; i--) {
    const start = monthsBack(thisMonth, i);
    const end = nextMonth(start);
    const inMonth = bills.filter((b) => b.date >= start && b.date < end && b.date <= today);
    if (!inMonth.length) continue;
    const byCategory = spendByCategory(inMonth.map((b) => ({ total: b.total, category: b.category, line_items: b.items }))).map((c) => ({ key: c.key, amount: c.amount }));
    past.push({ month: start, total: Math.round(inMonth.reduce((s, b) => s + b.total, 0) * 100) / 100, byCategory });
  }

  const budgetRow = budgetRes.data as { month: string; amount: number } | null;
  return {
    today,
    month,
    months,
    budget: budgetRow ? Number(budgetRow.amount) : null,
    budgetFrom: budgetRow && budgetRow.month !== month ? budgetRow.month : null,
    bills,
    knowledge: k.rows,
    past,
    failed: !!(budgetRes.error || billsRes.error || k.failed),
  };
}
