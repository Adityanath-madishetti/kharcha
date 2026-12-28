// The one place "what's left" is worked out. Pure, so it is unit-tested.
// left = budget − spent − payments still to come this month − goal set-aside.

const round2 = (n: number) => Math.round(n * 100) / 100;

export function leftToSpend({
  budget,
  spent,
  daysLeft,
  committed = 0,
  setAside = 0,
}: {
  budget: number | null;
  spent: number;
  daysLeft: number;
  committed?: number;
  setAside?: number;
}) {
  if (budget == null) return { left: null, perDay: null };
  const left = round2(budget - spent - committed - setAside);
  const perDay = left > 0 && daysLeft > 0 ? Math.floor(left / daysLeft) : null;
  return { left, perDay };
}

// "30,000", "₹ 30000", "30000.50" → a number; anything else → null.
export function parseRupees(input: string): number | null {
  const s = input.replace(/[,₹\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// The spending cap most worth a word on Home: one already passed (the most
// over first), else one nearly used up (90% or more). Null when every cap has
// room. Figures are the cap the user set and what the bills add up to.
export const CAP_NEAR = 0.9;
export function capAlert(
  caps: { label: string | null; category: string | null; amount: number | null }[],
  spentBy: Map<string, number>,
): { label: string; limit: number; spent: number; over: boolean } | null {
  let best: { label: string; limit: number; spent: number; over: boolean; score: number } | null = null;
  for (const c of caps) {
    if (!c.category || c.amount == null || c.amount <= 0) continue;
    const spent = Math.round((spentBy.get(c.category) ?? 0) * 100) / 100;
    const share = spent / c.amount;
    if (share < CAP_NEAR) continue;
    const over = spent > c.amount;
    const score = over ? 1e9 + (spent - c.amount) : share; // any cap passed outranks one nearly used
    if (!best || score > best.score) best = { label: c.label || c.category, limit: c.amount, spent, over, score };
  }
  if (!best) return null;
  const { score, ...out } = best;
  void score;
  return out;
}
