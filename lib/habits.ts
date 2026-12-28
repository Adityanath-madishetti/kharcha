// "Ask" notices habits from history: "this would be your 4th Swiggy order in
// 7 days; you usually have about 2 a week". Pure, so it is unit-tested. Counts
// come from the user's own saved bills, never from a model. It stays quiet
// unless this purchase is clearly more often than usual.

import { categoryLabel } from "./categories";

export type HabitBill = { merchant: string | null; merchant_en: string | null; category: string | null; date: string; total: number };
export type Habit = {
  label: string; // "Swiggy" or "Dining & delivery"
  by: "shop" | "category";
  nth: number; // this purchase would be the nth in the last 7 days
  perWeek: number; // usual purchases a week, over `weeks` weeks before that
  usual: number | null; // perWeek rounded for words; null means "less than once a week"
  weeks: number;
};

const WINDOW = 7;
const MAX_WEEKS = 8;
const MIN_WEEKS = 3;

const dayNum = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
const clean = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// The shop a question names, if the user has bills from it ("swiggy biryani").
function shopIn(question: string, bills: HabitBill[]): string | null {
  const q = ` ${clean(question)} `;
  const counts = new Map<string, { name: string; n: number }>();
  for (const b of bills) {
    for (const raw of [b.merchant_en, b.merchant]) {
      const key = clean(raw);
      if (key.length < 3 || !q.includes(` ${key} `)) continue;
      const c = counts.get(key) ?? { name: (b.merchant_en || b.merchant || key).trim(), n: 0 };
      c.n++;
      counts.set(key, c);
      break;
    }
  }
  let best: { key: string; n: number } | null = null;
  for (const [key, c] of counts) if (!best || c.n > best.n) best = { key, n: c.n };
  return best?.key ?? null;
}

// shopHint: the shop named in the question in English letters (Sarvam's price
// reader turns "స్విగ్గీ" into "Swiggy"), so a question in any script can match.
export function habitFor(question: string, category: string | null, bills: HabitBill[], today: string, shopHint?: string | null): Habit | null {
  const t = dayNum(today);
  const dated = bills.filter((b) => /^\d{4}-\d{2}-\d{2}$/.test(b.date) && dayNum(b.date) <= t);
  if (!dated.length) return null;
  const shop = shopIn(question, dated) ?? (shopHint ? shopIn(shopHint, dated) : null);
  const matches = (b: HabitBill) =>
    shop ? clean(b.merchant_en) === shop || clean(b.merchant) === shop : category != null && category !== "other" && b.category === category;
  if (!shop && (category == null || category === "other")) return null;

  const earliest = Math.min(...dated.map((b) => dayNum(b.date)));
  const windowStart = t - (WINDOW - 1);
  const weeks = Math.min(MAX_WEEKS, Math.floor((windowStart - earliest) / 7));
  if (weeks < MIN_WEEKS) return null; // not enough history to call anything usual
  const historyStart = windowStart - weeks * 7;

  let recent = 0;
  let before = 0;
  for (const b of dated) {
    if (!matches(b)) continue;
    const d = dayNum(b.date);
    if (d >= windowStart) recent++;
    else if (d >= historyStart) before++;
  }
  const perWeek = Math.round((before / weeks) * 100) / 100;
  const nth = recent + 1;
  // Quiet unless clearly more often than usual: at least the 2nd this week,
  // more than one above the usual weekly count, and half as many again.
  if (nth < 2 || nth <= perWeek + 1 || nth < perWeek * 1.5) return null;
  const name = shop ? (dated.find((b) => clean(b.merchant_en) === shop || clean(b.merchant) === shop)?.merchant_en || dated.find((b) => clean(b.merchant) === shop)?.merchant || shop) : categoryLabel(category!);
  return { label: name.trim(), by: shop ? "shop" : "category", nth, perWeek, usual: perWeek < 0.75 ? null : Math.round(perWeek), weeks };
}

const ORD = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
export const ordinal = ORD;

// "Your 4th Swiggy purchase in 7 days. You usually have about 2 a week."
export function habitLine(h: Habit): string {
  const what = h.by === "shop" ? `${h.label} purchase` : `${h.label.toLowerCase()} purchase`;
  const usual = h.usual == null ? "You usually have less than one a week." : `You usually have about ${h.usual} a week.`;
  return `This would be your ${ORD(h.nth)} ${what} in 7 days. ${usual}`;
}
