// Monthly vendor bill check (milk, newspaper, water cans). Pure, so it is
// unit-tested. The user describes the arrangement ("1 litre a day, 1½ on
// Sundays, ₹62 a litre, away 10–14"); Doc AI reads the vendor's card
// (lib/sarvam/docai.ts → extractMonthly). Every figure on the result screen is
// worked out here: what the arrangement says the month should cost, what the
// card adds up to, and where they differ, day by day. No model does sums.

import { asciiDigits } from "./ask";

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export const WEEKDAY_LABEL: Record<Weekday, string> = { sun: "Sundays", mon: "Mondays", tue: "Tuesdays", wed: "Wednesdays", thu: "Thursdays", fri: "Fridays", sat: "Saturdays" };

export type Range = { from: number; to: number };
export type Arrangement = {
  item: string; // "Milk"
  unit: string; // "litre"
  daily: number; // usual quantity each day
  weekdays: Partial<Record<Weekday, number>>; // a different quantity on some weekdays
  rate: number | null; // agreed rupees per unit
  away: Range[]; // dates in the billed month with no delivery
};

// What Doc AI read from the card. Mirrors ExtractedMonthly (server-only file).
export type MonthlyCard = {
  vendor?: string;
  item?: string;
  unit?: string;
  month?: string;
  rate?: number;
  quantity_total?: number;
  amount_total?: number;
  previous_balance?: number;
  days?: { day?: number; quantity?: number }[];
};

const MAX_QTY = 50;
const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() ? Number(v.replace(/[₹,\s]/g, "")) : NaN);

export function daysIn(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

export function weekdayOf(month: string, day: number): Weekday {
  return WEEKDAYS[new Date(`${month}-${String(day).padStart(2, "0")}T00:00:00Z`).getUTCDay()];
}

// The month before today's, which is what a vendor bills at the start of a month.
export function lastMonth(today: string): string {
  const [y, m] = today.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

// 1.5 → "1½", 0.5 → "½", 2.25 → "2¼".
export function qtyText(q: number): string {
  const whole = Math.floor(q + 1e-9);
  const f = ({ 0.25: "¼", 0.5: "½", 0.75: "¾" } as Record<number, string>)[round2(q - whole)];
  if (f) return `${whole || ""}${f}`;
  return String(round2(q));
}

// True when the date falls inside one of the days-away ranges.
export function awayOn(away: Range[], day: number): boolean {
  return away.some((r) => day >= r.from && day <= r.to);
}

export function expectedOn(a: Arrangement, month: string, day: number): number {
  if (awayOn(a.away, day)) return 0;
  return a.weekdays[weekdayOf(month, day)] ?? a.daily;
}

export type DayDiff = { day: number; card: number; expected: number; away: boolean };
export type Group = { qty: number; days: number };

export type Check = {
  month: string;
  days: number;
  expectedQty: number;
  groups: Group[]; // the worked sum: 20 days × 1 + 5 Sundays... grouped by quantity
  awayDays: number;
  rate: number | null; // the rate used for "expected" (agreed, else the card's)
  expectedAmount: number | null;
  hasGrid: boolean;
  cardSum: number | null; // the card's boxes added up
  billedQty: number | null;
  billedAmount: number | null;
  previousBalance: number | null;
  diffs: DayDiff[]; // days where the card and the arrangement disagree
  boxesVsTotal: { boxes: number; written: number } | null; // the card's own sum is off
  qtyTimesRate: { product: number; written: number } | null; // the card's multiplication is off
  rateDiff: { agreed: number; card: number } | null;
  difference: number | null; // billed − expected, rupees
  verdict: "over" | "under" | "match" | "unknown";
};

function cardDays(card: MonthlyCard, days: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const d of Array.isArray(card.days) ? card.days : []) {
    const day = num(d?.day);
    const q = num(d?.quantity);
    if (Number.isInteger(day) && day >= 1 && day <= days && q >= 0 && q <= MAX_QTY) out.set(day, round2((out.get(day) ?? 0) + q));
  }
  return out;
}

export function checkBill(a: Arrangement, card: MonthlyCard, month: string): Check {
  const days = daysIn(month);
  const grid = cardDays(card, days);
  // A card with only a total, or one or two stray marks, has no grid to compare.
  const hasGrid = grid.size >= 3;

  let expectedQty = 0;
  let awayDays = 0;
  const byQty = new Map<number, number>();
  const diffs: DayDiff[] = [];
  for (let d = 1; d <= days; d++) {
    const e = expectedOn(a, month, d);
    const away = awayOn(a.away, d);
    if (away) awayDays++;
    else byQty.set(e, (byQty.get(e) ?? 0) + 1);
    expectedQty += e;
    if (hasGrid) {
      const c = grid.get(d) ?? 0;
      if (Math.abs(c - e) > 0.001) diffs.push({ day: d, card: c, expected: e, away });
    }
  }
  expectedQty = round2(expectedQty);
  const groups = [...byQty.entries()].filter(([q]) => q > 0).sort((x, y) => y[1] - x[1]).map(([qty, n]) => ({ qty, days: n }));

  const cardRate = num(card.rate) > 0 ? round2(num(card.rate)) : null;
  const agreed = a.rate != null && a.rate > 0 ? round2(a.rate) : null;
  const rate = agreed ?? cardRate;
  const cardSum = hasGrid ? round2([...grid.values()].reduce((s, q) => s + q, 0)) : null;
  const writtenQty = num(card.quantity_total) > 0 ? round2(num(card.quantity_total)) : null;
  const writtenAmount = num(card.amount_total) > 0 ? round2(num(card.amount_total)) : null;
  const billedQty = writtenQty ?? cardSum;
  const billedAmount = writtenAmount ?? (billedQty != null && cardRate != null ? round2(billedQty * cardRate) : null);
  const expectedAmount = rate != null ? round2(expectedQty * rate) : null;
  const prev = num(card.previous_balance);

  const boxesVsTotal = cardSum != null && writtenQty != null && Math.abs(cardSum - writtenQty) > 0.01 ? { boxes: cardSum, written: writtenQty } : null;
  const product = writtenQty != null && cardRate != null ? round2(writtenQty * cardRate) : null;
  const qtyTimesRate = product != null && writtenAmount != null && Math.abs(product - writtenAmount) >= 1 ? { product, written: writtenAmount } : null;
  const rateDiff = agreed != null && cardRate != null && Math.abs(agreed - cardRate) > 0.001 ? { agreed, card: cardRate } : null;
  const difference = billedAmount != null && expectedAmount != null ? round2(billedAmount - expectedAmount) : null;
  const verdict = difference == null ? "unknown" : difference >= 1 ? "over" : difference <= -1 ? "under" : "match";

  return {
    month, days, expectedQty, groups, awayDays, rate, expectedAmount, hasGrid, cardSum, billedQty, billedAmount,
    previousBalance: Number.isFinite(prev) && prev > 0 ? round2(prev) : null,
    diffs, boxesVsTotal, qtyTimesRate, rateDiff, difference, verdict,
  };
}

// Names a line of the worked sum: "Sundays" for a weekday's own quantity,
// "days" for the usual one.
export function groupLabel(a: Arrangement, qty: number): string {
  const days = WEEKDAYS.filter((w) => a.weekdays[w] === qty);
  if (!days.length || qty === a.daily) return "days";
  return days.map((w) => WEEKDAY_LABEL[w]).join(" and ");
}

// "10, 11, 12, 13 and 14" → "10–14"; "3, 7, 8" → "3, 7–8".
export function dayRuns(days: number[]): string {
  const s = [...days].sort((x, y) => x - y);
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(j > i ? `${s[i]}–${s[j]}` : String(s[i]));
    i = j;
  }
  return out.join(", ");
}

// --- The arrangement Sarvam 105B proposes from the user's words -----------

// Keep only what the user's words support: day numbers and the rate must be
// figures they wrote (or Saaras wrote down as digits); quantities are small
// and checked for range. The form shows the result for the user to fix.
export function cleanArrangement(raw: Record<string, unknown> | null, text: string): Arrangement | null {
  if (!raw) return null;
  const said = new Set((asciiDigits(text).match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
  const str = (v: unknown, d: string) => (typeof v === "string" && v.trim() && v.trim().toLowerCase() !== "null" ? v.trim().slice(0, 40) : d);
  const qty = (v: unknown) => {
    const n = num(v);
    return n >= 0 && n <= MAX_QTY ? round2(n) : undefined;
  };
  const daily = qty(raw.daily) ?? 1;
  const weekdays: Partial<Record<Weekday, number>> = {};
  if (raw.weekdays && typeof raw.weekdays === "object") {
    for (const [k, v] of Object.entries(raw.weekdays as Record<string, unknown>)) {
      const w = k.slice(0, 3).toLowerCase() as Weekday;
      const q = qty(v);
      if (WEEKDAYS.includes(w) && q !== undefined && q !== daily) weekdays[w] = q;
    }
  }
  const r = num(raw.rate);
  const rate = r > 0 && r <= 10_000 && said.has(round2(r)) ? round2(r) : null;
  const away: Range[] = [];
  for (const x of Array.isArray(raw.away) ? raw.away.slice(0, 6) : []) {
    const from = num((x as Record<string, unknown>)?.from);
    const to = num((x as Record<string, unknown>)?.to ?? (x as Record<string, unknown>)?.from);
    if (Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to <= 31 && from <= to && said.has(from) && (said.has(to) || to === 31)) away.push({ from, to }); // 31: "from the 20th" runs to the month's end
  }
  return { item: str(raw.item, "Milk"), unit: str(raw.unit, "litre"), daily, weekdays, rate, away };
}
