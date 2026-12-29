// The planner's read tools over the user's own bills: find bills, add up
// spending, an item's price history, and a close check of one bill. Plain
// arithmetic, no AI: every figure the chat can say about bills comes from here.

import { categoryLabel, isCategory, spendByCategory } from "@/lib/categories";
import { median, parseQuantity, priceFlag, type Purchase } from "@/lib/pricing";

export type LItem = {
  name: string; // English when we have it
  original: string; // as written on the bill
  key: string | null; // price-memory key (normalized_name)
  quantity: string | null;
  unitPrice: number | null;
  amount: number | null;
  category: string | null;
};
export type LBill = {
  id: string;
  date: string; // YYYY-MM-DD, the day the bill counts on
  shop: string | null; // English when we have it
  shopOriginal: string | null;
  total: number;
  category: string | null;
  source: string;
  items: LItem[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const lc = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/\s+/g, " ").trim();

// "tomatoes" also finds "tomato"; Indic text is matched as written.
function words(q: string) {
  const w = lc(q);
  if (!w) return [];
  const out = new Set([w]);
  if (/[a-z]{4,}es$/.test(w)) out.add(w.slice(0, -2));
  if (/[a-z]{3,}s$/.test(w)) out.add(w.slice(0, -1));
  return [...out];
}
const hit = (hay: (string | null | undefined)[], ws: string[]) => ws.some((w) => hay.some((h) => lc(h).includes(w)));

export const shopHit = (b: LBill, q: string) => hit([b.shop, b.shopOriginal], words(q));
export const itemHit = (i: LItem, q: string) => hit([i.name, i.original, i.key], words(q));

export type BillQuery = { text?: string | null; shop?: string | null; item?: string | null; category?: string | null; from?: string | null; to?: string | null };

export function filterBills(bills: LBill[], q: BillQuery) {
  return bills
    .filter((b) => (!q.from || b.date >= q.from) && (!q.to || b.date <= q.to))
    .filter((b) => !q.shop || shopHit(b, q.shop))
    .filter((b) => !q.item || b.items.some((i) => itemHit(i, q.item!)))
    .filter((b) => !q.text || shopHit(b, q.text) || b.items.some((i) => itemHit(i, q.text!)))
    .filter((b) => !q.category || b.category === q.category || b.items.some((i) => i.category === q.category))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function findBills(bills: LBill[], q: BillQuery, limit = 8) {
  const found = filterBills(bills, q);
  const itemQ = q.item || q.text;
  const rows = found.map((b) => {
    const items = itemQ && !(q.text && shopHit(b, q.text)) ? b.items.filter((i) => itemHit(i, itemQ)) : [];
    return {
      bill_id: b.id,
      date: b.date,
      shop: b.shop,
      total: r2(b.total),
      category: b.category,
      matching_items: items.map((i) => ({ item: i.name, amount: i.amount, quantity: i.quantity })),
    };
  });
  const itemTotal = rows.reduce((s, r) => s + r.matching_items.reduce((t, i) => t + (Number(i.amount) || 0), 0), 0);
  return {
    count: rows.length,
    total_of_these_bills: r2(found.reduce((s, b) => s + b.total, 0)),
    total_of_matching_items: itemTotal ? r2(itemTotal) : null,
    first_date: found.length ? found[found.length - 1].date : null,
    last_date: found.length ? found[0].date : null,
    bills: rows.slice(0, limit),
    more_not_listed: Math.max(0, rows.length - limit),
  };
}

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export type GroupBy = "shop" | "category" | "item" | "month" | "weekday";

export function spendingSummary(bills: LBill[], q: { from?: string | null; to?: string | null; by: GroupBy; category?: string | null }, top = 10) {
  const found = filterBills(bills, { from: q.from, to: q.to, category: q.category });
  const groups = new Map<string, { amount: number; count: number }>();
  const add = (k: string, v: number) => {
    const g = groups.get(k) ?? { amount: 0, count: 0 };
    g.amount += v;
    g.count += 1;
    groups.set(k, g);
  };
  if (q.by === "category") {
    for (const c of spendByCategory(found.map((b) => ({ total: b.total, category: b.category, line_items: b.items })))) {
      groups.set(c.key, { amount: c.amount, count: found.filter((b) => b.category === c.key || b.items.some((i) => i.category === c.key)).length });
    }
  } else if (q.by === "item") {
    for (const b of found) for (const i of b.items) if ((i.amount ?? 0) > 0 && (!q.category || i.category === q.category || (!i.category && b.category === q.category))) add(i.key || lc(i.name), i.amount!);
  } else {
    for (const b of found) {
      const k = q.by === "shop" ? b.shop || "Shop not named" : q.by === "month" ? b.date.slice(0, 7) : WEEKDAY[new Date(`${b.date}T00:00:00Z`).getUTCDay()];
      add(k, b.total);
    }
  }
  const total = found.reduce((s, b) => s + b.total, 0);
  const list = [...groups.entries()]
    .map(([name, g]) => ({ name: q.by === "category" && isCategory(name) ? categoryLabel(name) : name, amount: r2(g.amount), times: g.count }))
    .sort((a, b) => (q.by === "month" ? (a.name < b.name ? -1 : 1) : b.amount - a.amount));
  return {
    from: q.from ?? (found.length ? found[found.length - 1].date : null),
    to: q.to ?? (found.length ? found[0].date : null),
    bills: found.length,
    total: r2(total),
    groups: list.slice(0, q.by === "month" ? 24 : top),
    other_groups_not_listed: q.by === "month" ? 0 : Math.max(0, list.length - top),
  };
}

const PER: Record<string, string> = { kg: "kg", l: "litre", pc: "piece", pkt: "packet", n: "each" };

export function itemPrices(bills: LBill[], item: string, limit = 12) {
  const lines = bills
    .flatMap((b) => b.items.filter((i) => itemHit(i, item) && (i.amount ?? 0) > 0).map((i) => ({ b, i })))
    .sort((x, y) => (x.b.date < y.b.date ? 1 : -1));
  const rows = lines.map(({ b, i }) => {
    const q = parseQuantity(i.quantity);
    return {
      date: b.date,
      shop: b.shop,
      bill_id: b.id,
      item: i.name,
      quantity: i.quantity,
      paid: r2(i.amount!),
      per_unit: q ? r2(i.amount! / q.value) : null,
      unit: q ? PER[q.unit] : null,
    };
  });
  // Per shop, the usual price per unit (median), only where units match.
  const byShop = new Map<string, { shop: string; unit: string; prices: number[] }>();
  for (const r of rows) {
    if (r.per_unit == null || !r.unit) continue;
    const k = `${lc(r.shop)}|${r.unit}`;
    const g = byShop.get(k) ?? { shop: r.shop ?? "Shop not named", unit: r.unit, prices: [] };
    g.prices.push(r.per_unit);
    byShop.set(k, g);
  }
  const shops = [...byShop.values()]
    .map((g) => ({ shop: g.shop, usual_price_per_unit: r2(median(g.prices)), unit: g.unit, times: g.prices.length }))
    .sort((a, b) => a.usual_price_per_unit - b.usual_price_per_unit);
  return {
    item,
    times_bought: rows.length,
    total_spent: r2(rows.reduce((s, r) => s + r.paid, 0)),
    purchases: rows.slice(0, limit),
    by_shop_cheapest_first: shops,
  };
}

// ── checking one bill closely ───────────────────────────────────────────────

export type Finding = { kind: "adds_up" | "total_mismatch" | "duplicate" | "charge" | "service_charge" | "tax" | "tax_mismatch" | "price"; warn: boolean; text: string };

const CHARGES: [RegExp, string][] = [
  [/service\s*charge|सर्विस चार्ज/i, "Service charge"],
  [/packag|packing|container/i, "Packaging"],
  [/delivery|shipping/i, "Delivery fee"],
  [/convenience|platform|handling|small\s*cart|surge|rain\s*fee|late\s*night/i, "Platform or handling fee"],
  [/\btip\b|gratuity/i, "Tip"],
  [/round\s*off|rounding|round-off/i, "Round-off"],
  [/discount|coupon|offer|savings/i, "Discount"],
];
const TAX = /\b(c\s*gst|s\s*gst|i\s*gst|u\s*gst|gst|vat|tax|cess)\b/i;
const inr = (n: number) => `₹${r2(n).toLocaleString("en-IN")}`;

export function chargeKind(name: string): string | null {
  if (TAX.test(name)) return "Tax";
  for (const [re, label] of CHARGES) if (re.test(name)) return label;
  return null;
}

export function pickBill(bills: LBill[], q: { bill_id?: string | null; shop?: string | null }) {
  if (q.bill_id) return bills.find((b) => b.id === q.bill_id) ?? null;
  const sorted = [...bills].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  if (q.shop) return sorted.find((b) => shopHit(b, q.shop!)) ?? null;
  return sorted.find((b) => b.items.length > 1) ?? sorted[0] ?? null;
}

export function checkBill(bill: LBill, all: LBill[]) {
  const findings: Finding[] = [];
  const priced = bill.items.filter((i) => i.amount != null);
  const charges = priced.map((i) => ({ i, kind: chargeKind(i.name) || chargeKind(i.original) }));
  const goods = charges.filter((c) => !c.kind).map((c) => c.i);

  if (priced.length) {
    const sum = r2(priced.reduce((s, i) => s + (chargeKind(i.name) === "Discount" ? -Math.abs(i.amount!) : i.amount!), 0));
    const gap = r2(bill.total - sum);
    if (Math.abs(gap) >= 1) {
      findings.push({ kind: "total_mismatch", warn: true, text: `The items add up to ${inr(sum)}, but the bill's total is ${inr(bill.total)}: ${inr(Math.abs(gap))} ${gap > 0 ? "more than the items" : "less than the items"}.` });
    } else {
      findings.push({ kind: "adds_up", warn: false, text: `The ${priced.length} lines add up to the total, ${inr(bill.total)}.` });
    }
  } else {
    findings.push({ kind: "adds_up", warn: false, text: `This bill has only a total (${inr(bill.total)}), no items to check.` });
  }

  const seen = new Map<string, number>();
  for (const i of goods) {
    const k = `${lc(i.name)}|${i.amount}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  for (const [k, n] of seen) if (n > 1) findings.push({ kind: "duplicate", warn: true, text: `${k.split("|")[0]} at ${inr(Number(k.split("|")[1]))} appears ${n} times. Check it was really bought ${n} times.` });

  const goodsTotal = r2(goods.reduce((s, i) => s + i.amount!, 0));
  for (const { i, kind } of charges) {
    if (!kind || kind === "Tax") continue;
    const pct = goodsTotal > 0 ? Math.round((Math.abs(i.amount!) / goodsTotal) * 1000) / 10 : null;
    findings.push({
      kind: kind === "Service charge" ? "service_charge" : "charge",
      warn: kind === "Service charge" || kind === "Platform or handling fee",
      // "Delivery fee: ₹39", not "Delivery fee: Delivery fee, ₹39" when the line already says it.
      text: `${kind}: ${lc(i.name) === lc(kind) ? "" : `${i.name}, `}${inr(Math.abs(i.amount!))}${pct != null ? ` (${pct}% of the items)` : ""}.`,
    });
  }

  const taxes = charges.filter((c) => c.kind === "Tax").map((c) => c.i);
  if (taxes.length) {
    const taxTotal = r2(taxes.reduce((s, i) => s + i.amount!, 0));
    const pct = goodsTotal > 0 ? Math.round((taxTotal / goodsTotal) * 1000) / 10 : null;
    findings.push({ kind: "tax", warn: false, text: `Tax lines: ${taxes.map((t) => `${t.name} ${inr(t.amount!)}`).join(", ")}${pct != null ? `, ${pct}% of the items` : ""}.` });
    const c = taxes.find((t) => /c\s*gst/i.test(t.name));
    const s = taxes.find((t) => /s\s*gst|u\s*gst/i.test(t.name));
    if (c && s && Math.abs(c.amount! - s.amount!) >= 1) findings.push({ kind: "tax_mismatch", warn: true, text: `CGST (${inr(c.amount!)}) and SGST (${inr(s.amount!)}) should be equal, and here they are not.` });
  }

  // Each item against what you paid for it on other bills.
  const others = all.filter((b) => b.id !== bill.id && b.date <= bill.date);
  for (const i of goods) {
    if (!i.key) continue;
    const history: Purchase[] = others.flatMap((b) => b.items.filter((x) => x.key === i.key).map((x) => ({ amount: x.amount, quantity: x.quantity, shop: b.shop })));
    const f = priceFlag({ amount: i.amount, quantity: i.quantity, shop: bill.shop }, history);
    if (f) findings.push({ kind: "price", warn: true, text: `${i.name}: ${inr(f.paid)}${f.per} here, you usually pay ${inr(f.usual)}${f.per}${f.usualShop ? ` at ${f.usualShop}` : ""}. That's ${inr(f.extra)} more on this line.` });
  }

  return {
    bill: { bill_id: bill.id, date: bill.date, shop: bill.shop, total: r2(bill.total), lines: bill.items.map((i) => ({ item: i.name, quantity: i.quantity, amount: i.amount })) },
    findings,
    worth_a_look: findings.filter((f) => f.warn).length,
  };
}
