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
