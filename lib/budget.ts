// The one place "what's left" is worked out. Pure, so it is unit-tested.
// Day 3 adds upcoming commitments and goal set-aside to the subtraction.

const round2 = (n: number) => Math.round(n * 100) / 100;

export function leftToSpend({ budget, spent, daysLeft }: { budget: number | null; spent: number; daysLeft: number }) {
  if (budget == null) return { left: null, perDay: null };
  const left = round2(budget - spent);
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
