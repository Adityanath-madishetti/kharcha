// Sample data for the demo account: two earlier months and this month up to
// today, built relative to today so it always looks current. Pure and
// deterministic (same day in → same data out), so it is unit-tested, and the
// twentieth visitor sees what the first did.
//
// The story it tells, so every Analysis card has something true to say:
// - Budget ₹23,000. Rent ₹9,000 (paid on the 5th via Mark paid), electricity
//   ₹1,400 on the 20th, a Goa trip goal of ₹24,000 (₹4,000 a month).
// - Day-to-day spending runs a little hot this month: Swiggy 8 times instead
//   of 4, so the pace card warns and Dining moves most.
// - Tomatoes bought at Ratnadeep for ₹58/kg against ₹34/kg at Rythu Bazaar.
// - Sunflower oil creeping up: ₹145 → ₹156 → ₹168 a litre.
// - About 20 chais a month, autos by voice, a one-off ₹4,500 shopping bill two months ago.
// - Item names in Telugu with English alongside, as the app stores them.

import { normalizeName } from "./translate-text";

export type SeedItem = { description: string; description_en: string; normalized_name: string | null; quantity: string | null; amount: number; category: string; position: number };
export type SeedReceipt = {
  id: string;
  source: "photo" | "voice" | "manual";
  source_type: string | null;
  merchant: string;
  merchant_en: string;
  category: string;
  receipt_date: string;
  total: number;
  created_at: string;
  raw: Record<string, unknown> | null;
  items: SeedItem[];
};
export type SeedKnowledge = {
  id: string;
  kind: "commitment" | "goal" | "target" | "context";
  raw_text: string;
  label: string;
  amount: number | null;
  due_day: number | null;
  target_date: string | null;
  category: string | null;
  paid_month: string | null;
  source: "text" | "voice";
  created_at: string;
};
export type Seed = { budgets: { month: string; amount: number }[]; knowledge: SeedKnowledge[]; receipts: SeedReceipt[] };

export const DEMO_BUDGET = 23000;

// Small deterministic PRNG, so amounts vary but a re-seed is identical.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A UUID that is the same for the same inputs (v4-shaped), so ids are stable.
function stableId(r: () => number) {
  const h = Array.from({ length: 32 }, () => Math.floor(r() * 16).toString(16)).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${"89ab"[Math.floor(r() * 4)]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const pad = (n: number) => String(n).padStart(2, "0");
function monthStart(today: string, back: number) {
  let [y, m] = today.split("-").map(Number);
  m -= back;
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return `${y}-${pad(m)}-01`;
}
const daysIn = (start: string) => new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0)).getUTCDate();
const at = (start: string, d: number) => `${start.slice(0, 8)}${pad(d)}`;

const item = (te: string, en: string, quantity: string | null, amount: number, category: string, position: number): SeedItem => ({
  description: te,
  description_en: en,
  normalized_name: normalizeName(en),
  quantity,
  amount,
  category,
  position,
});

export function buildDemoSeed(today: string): Seed {
  const r = rng(Number(today.replace(/-/g, "")));
  const receipts: SeedReceipt[] = [];
  const knowledge: SeedKnowledge[] = [];
  const cur = monthStart(today, 0);
  const first = monthStart(today, 2);
  const goalMonth = monthStart(today, -3);

  const rentId = stableId(r);
  const powerId = stableId(r);
  const todayDay = Number(today.slice(8, 10));
  knowledge.push(
    { id: rentId, kind: "commitment", raw_text: "Rent is 9000 on the 5th", label: "Rent", amount: 9000, due_day: 5, target_date: null, category: "rent", paid_month: todayDay >= 5 ? cur : null, source: "text", created_at: `${first}T09:00:00+05:30` },
    { id: powerId, kind: "commitment", raw_text: "కరెంట్ బిల్లు 1400, 20వ తేదీ", label: "Electricity", amount: 1400, due_day: 20, target_date: null, category: "bills", paid_month: todayDay >= 20 ? cur : null, source: "voice", created_at: `${first}T09:05:00+05:30` },
    { id: stableId(r), kind: "goal", raw_text: "Save 24000 for a Goa trip", label: "Goa trip", amount: 24000, due_day: null, target_date: at(goalMonth, 15), category: null, paid_month: null, source: "text", created_at: `${first}T09:10:00+05:30` },
    { id: stableId(r), kind: "target", raw_text: "Keep eating out under 3000 a month", label: "Eating out", amount: 3000, due_day: null, target_date: null, category: "dining", paid_month: null, source: "text", created_at: `${first}T09:15:00+05:30` },
    { id: stableId(r), kind: "target", raw_text: "Groceries under 4000", label: "Groceries", amount: 4000, due_day: null, target_date: null, category: "groceries", paid_month: null, source: "text", created_at: `${first}T09:20:00+05:30` },
    { id: stableId(r), kind: "context", raw_text: "Trying to order in less this month", label: "Ordering in less", amount: null, due_day: null, target_date: null, category: null, paid_month: null, source: "voice", created_at: `${first}T09:25:00+05:30` },
  );

  const add = (start: string, d: number, hour: number, rec: Omit<SeedReceipt, "id" | "receipt_date" | "created_at" | "total" | "raw"> & { total?: number; raw?: Record<string, unknown> | null }) => {
    const date = at(start, d);
    const total = rec.total ?? rec.items.reduce((s, i) => s + i.amount, 0);
    receipts.push({ ...rec, id: stableId(r), receipt_date: date, created_at: `${date}T${pad(hour)}:${pad(Math.floor(r() * 60))}:00+05:30`, total, raw: rec.raw ?? null });
  };
  const near = (base: number, spread: number) => Math.round(base + (r() - 0.5) * 2 * spread);

  for (let back = 2; back >= 0; back--) {
    const start = monthStart(today, back);
    const last = back === 0 ? todayDay : daysIn(start);
    const isCur = back === 0;
    const oil = [168, 156, 145][back];
    const swiggyDays = isCur ? [2, 6, 9, 13, 16, 20, 23, 27] : [6, 13, 20, 27];
    const dishes: [string, number][] = [["Chicken Biryani", 280], ["Paneer Butter Masala", 240]];
    let order = 0;

    for (let d = 1; d <= last; d++) {
      // Chai, most days.
      if (d % 3 !== 0) add(start, d, 8, { source: "manual", source_type: null, merchant: "Chai stall", merchant_en: "Chai stall", category: "dining", items: [item("చాయ్", "Chai", "1", 20, "dining", 0)] });
      // Autos, said by voice: total only.
      if (d % 4 === 1) add(start, d, 19, { source: "voice", source_type: null, merchant: "ఆటో", merchant_en: "Auto", category: "transport", items: [], total: near(85, 25) });
      // Rent and electricity, added by Mark paid.
      if (d === 5) add(start, d, 10, { source: "manual", source_type: null, merchant: "Rent", merchant_en: "Rent", category: "rent", items: [], total: 9000, raw: { from_knowledge: rentId } });
      if (d === 20) add(start, d, 10, { source: "manual", source_type: null, merchant: "Electricity", merchant_en: "Electricity", category: "bills", items: [], total: 1400, raw: { from_knowledge: powerId } });
      // Swiggy orders, from screenshots.
      if (swiggyDays.includes(d)) {
        const [dish, price] = dishes[order++ % dishes.length];
        add(start, d, 21, {
          source: "photo", source_type: "screenshot", merchant: "Swiggy", merchant_en: "Swiggy", category: "dining",
          items: [item(dish, dish, "1", price, "dining", 0), item("Delivery fee", "Delivery fee", null, 39, "dining", 1), item("Platform fee", "Platform fee", null, 10, "dining", 2)],
        });
      }
      // Vegetables at Rythu Bazaar, weekly, handwritten slips.
      if (d % 7 === 3) {
        add(start, d, 9, {
          source: "photo", source_type: "handwritten_slip", merchant: "రైతు బజార్", merchant_en: "Rythu Bazaar", category: "vegetables",
          items: [item("టమాటా", "Tomato", "1 kg", 34, "vegetables", 0), item("ఉల్లిపాయలు", "Onion", "2 kg", 60, "vegetables", 1), item("పాలకూర", "Spinach", "1 bunch", 20, "vegetables", 2)],
        });
      }
      // This month: tomatoes at Ratnadeep for much more.
      if (isCur && [8, 15, 22].includes(d)) {
        add(start, d, 18, {
          source: "photo", source_type: "printed_receipt", merchant: "Ratnadeep Supermarket", merchant_en: "Ratnadeep Supermarket", category: "vegetables",
          items: [item("Tomato", "Tomato", "2 kg", 116, "vegetables", 0), item("Banana", "Banana", "1 dozen", 60, "vegetables", 1)],
        });
      }
      // Kirana twice a month.
      if (d === 1 || d === 15) {
        add(start, d, 11, {
          source: "photo", source_type: "printed_receipt", merchant: "శ్రీ లక్ష్మి కిరాణా", merchant_en: "Sri Lakshmi Kirana", category: "groceries",
          items: [
            item("బియ్యం", "Rice", "5 kg", 320, "groceries", 0),
            item("కందిపప్పు", "Toor dal", "1 kg", 160, "groceries", 1),
            item("సన్‌ఫ్లవర్ ఆయిల్", "Sunflower oil", "1 L", oil, "groceries", 2),
            item("గోధుమ పిండి", "Wheat flour", "5 kg", 260, "groceries", 3),
          ],
        });
      }
      if (d === 8 || d === 22) add(start, d, 17, { source: "manual", source_type: null, merchant: "Indian Oil", merchant_en: "Indian Oil", category: "fuel", items: [], total: 500 });
      if (d === 11) add(start, d, 12, { source: "manual", source_type: null, merchant: "Jio recharge", merchant_en: "Jio recharge", category: "bills", items: [], total: 299 });
      if (d === 18 && back < 2) add(start, d, 20, { source: "manual", source_type: null, merchant: "PVR", merchant_en: "PVR", category: "entertainment", items: [], total: 560 });
      if (d === 14 && back === 2) {
        add(start, d, 16, {
          source: "photo", source_type: "printed_receipt", merchant: "Reliance Trends", merchant_en: "Reliance Trends", category: "shopping",
          items: [item("Kurta", "Kurta", "2", 2400, "shopping", 0), item("Jeans", "Jeans", "1", 2100, "shopping", 1)],
        });
      }
    }
  }

  return {
    budgets: [2, 1, 0].map((b) => ({ month: monthStart(today, b), amount: DEMO_BUDGET })),
    knowledge,
    receipts,
  };
}

// The seed's ids are the same for every account built on a given day, so two
// guests seeded that day would collide on primary keys. Give one copy its own
// ids, keeping the Mark-paid links (raw.from_knowledge) pointing at the right
// commitment.
export function withFreshIds(seed: Seed, newId: () => string): Seed {
  const ids = new Map<string, string>();
  const swap = (id: string) => {
    if (!ids.has(id)) ids.set(id, newId());
    return ids.get(id)!;
  };
  const knowledge = seed.knowledge.map((k) => ({ ...k, id: swap(k.id) }));
  const receipts = seed.receipts.map((r) => {
    const link = r.raw?.from_knowledge;
    const raw = typeof link === "string" ? { ...r.raw, from_knowledge: swap(link) } : r.raw;
    return { ...r, id: swap(r.id), raw, items: r.items.map((i) => ({ ...i })) };
  });
  return { budgets: seed.budgets.map((b) => ({ ...b })), knowledge, receipts };
}
