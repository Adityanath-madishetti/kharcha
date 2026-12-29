import { describe, expect, it } from "vitest";
import {
  analyse,
  caps,
  moved,
  noteFacts,
  noteNumbers,
  sameFigures,
  overpaid,
  pace,
  plainNote,
  priceCreep,
  quietNote,
  smallOnes,
  whereItWent,
  type AnalysisInput,
  type AReceipt,
  type AItem,
} from "@/lib/analysis";

let n = 0;
const item = (name: string, amount: number, category: string, quantity: string | null = null): AItem => ({
  key: name.toLowerCase(),
  name,
  amount,
  quantity,
  category,
});
const bill = (date: string, total: number, opts: Partial<AReceipt> = {}): AReceipt => ({
  id: `r${++n}`,
  date,
  createdAt: `${date}T10:00:00Z`,
  total,
  category: opts.category ?? "other",
  merchant: opts.merchant ?? null,
  source: opts.source ?? "manual",
  fromKnowledge: opts.fromKnowledge ?? false,
  items: opts.items ?? [],
});
const base = (over: Partial<AnalysisInput> = {}): AnalysisInput => ({
  today: "2026-12-20",
  budget: 30000,
  committed: 0,
  setAside: 0,
  targets: [],
  receipts: [],
  ...over,
});
// n bills of `each` on consecutive days of a month, starting on day `from`.
const daily = (month: string, from: number, count: number, each: number, category = "dining") =>
  Array.from({ length: count }, (_, i) => bill(`${month}-${String(from + i).padStart(2, "0")}`, each, { category }));

describe("pace", () => {
  it("has no state without a budget", () => {
    expect(pace(base({ budget: null, receipts: daily("2026-12", 1, 10, 100) })).state).toBe("no_budget");
  });

  it("is too early before day 7 or with fewer than 5 bills", () => {
    expect(pace(base({ today: "2026-12-06", receipts: daily("2026-12", 1, 6, 100) })).state).toBe("early");
    expect(pace(base({ today: "2026-12-20", receipts: daily("2026-12", 1, 4, 100) })).state).toBe("early");
  });

  it("says over on any day once the money left is below zero", () => {
    const p = pace(base({ today: "2026-12-03", budget: 1000, receipts: [bill("2026-12-02", 1500)] }));
    expect(p.state).toBe("over");
    expect(p.projectedShort).toBe(500);
  });

  it("is on track when the flexible pace fits what is left", () => {
    // 20 days × ₹500 = ₹10,000 spent; ₹20,000 left for 12 days at ₹500 = ₹6,000.
    const p = pace(base({ receipts: daily("2026-12", 1, 20, 500) }));
    expect(p.state).toBe("on_track");
    expect(p.left).toBe(20000);
    expect(p.runOutDay).toBeNull();
  });

  it("finds the run-out day and the shortfall at the current pace", () => {
    // Budget 15,000; 20 days × ₹600 = ₹12,000 spent; left ₹3,000; rate ₹600/day.
    const p = pace(base({ budget: 15000, receipts: daily("2026-12", 1, 20, 600) }));
    expect(p.state).toBe("runs_out");
    expect(p.left).toBe(3000);
    expect(p.runOutDay).toBe(25); // 3,000 covers 5 days from today (20th–24th); out on the 25th
    // 12 days left (today included, as on Home) × ₹600 = ₹7,200 against ₹3,000 → ₹4,200 short.
    expect(p.daysLeft).toBe(12);
    expect(p.projectedShort).toBe(4200);
    expect(p.left! - p.daysLeft * p.rate!).toBe(-4200); // what a reader can check from the card
  });

  it("leaves rent, bills and Mark-paid bills out of the pace", () => {
    const receipts = [
      ...daily("2026-12", 1, 20, 300),
      bill("2026-12-05", 9000, { category: "rent", fromKnowledge: true }),
      bill("2026-12-06", 2000, { category: "bills" }),
    ];
    const p = pace(base({ budget: 25000, receipts }));
    expect(p.spent).toBe(17000);
    expect(p.flexSpent).toBe(6000);
    // left 8,000; flexible ₹300/day × 12 = ₹3,600 → on track, though all-spend pace (850/day) would not be.
    expect(p.state).toBe("on_track");
  });

  it("puts goal saving at risk only up to the shortfall", () => {
    const p = pace(base({ budget: 17000, setAside: 2000, receipts: daily("2026-12", 1, 20, 600) }));
    // left = 17000 − 12000 − 2000 = 3000 → short 4200 → goal at risk min(4200, 2000)
    expect(p.goalAtRisk).toBe(2000);
    const q = pace(base({ budget: 17000, setAside: 5000, receipts: daily("2026-12", 1, 20, 400) }));
    // left = 17000 − 8000 − 5000 = 4000; 12 × 400 = 4800 → short 800 → at risk 800
    expect(q.state).toBe("runs_out");
    expect(q.goalAtRisk).toBe(800);
  });

  it("compares with last month only to the same day, clamped to its length", () => {
    const receipts = [
      ...daily("2026-02", 1, 28, 100), // February: 28 days
      ...daily("2026-03", 1, 10, 100),
    ];
    const p = pace(base({ today: "2026-03-31", receipts }));
    expect(p.lastSameDay).toBe(2800);
    const q = pace(base({ today: "2026-03-10", receipts }));
    expect(q.lastSameDay).toBe(1000);
  });

  it("crosses the year: January compares with December", () => {
    const receipts = [...daily("2025-12", 1, 10, 200), ...daily("2026-01", 1, 10, 100)];
    const p = pace(base({ today: "2026-01-10", receipts }));
    expect(p.lastSameDay).toBe(2000);
    expect(p.lastDaily).toHaveLength(31);
  });

  it("builds cumulative day series for the chart", () => {
    const p = pace(base({ today: "2026-12-04", receipts: [bill("2026-12-01", 100), bill("2026-12-03", 50), bill("2026-12-03", 25)] }));
    expect(p.daily).toEqual([100, 100, 175, 175]);
  });

  it("ignores bills dated after today", () => {
    const p = pace(base({ receipts: [...daily("2026-12", 1, 10, 100), bill("2026-12-25", 5000)] }));
    expect(p.spent).toBe(1000);
  });
});

describe("caps", () => {
  const targets = [{ id: "t1", label: "Eat out less", category: "dining", amount: 3000 }];

  it("marks a cap already passed", () => {
    const c = caps(base({ targets, receipts: daily("2026-12", 1, 8, 400) }));
    expect(c[0]).toMatchObject({ state: "over", spent: 3200, cap: 3000 });
  });

  it("projects the pass day only from day 10 with 3+ entries", () => {
    // Day 12, ₹200 × 12 = 2,400 → ₹200/day; ₹600 to go is 3 days counting today (12th–14th).
    const c = caps(base({ today: "2026-12-12", targets, receipts: daily("2026-12", 1, 12, 200) }));
    expect(c[0]).toMatchObject({ state: "pace_over", passDay: 14, evenToday: 1161 });
    const early = caps(base({ today: "2026-12-09", targets, receipts: daily("2026-12", 1, 9, 300) }));
    expect(early[0].state).toBe("inside");
  });

  it("never projects lumpy categories", () => {
    const c = caps(base({ targets: [{ id: "t", label: "Health", category: "health", amount: 3000 }], receipts: daily("2026-12", 1, 12, 200, "health") }));
    expect(c[0].state).toBe("inside");
  });

  it("counts item-level categories, not the bill's", () => {
    const receipts = [bill("2026-12-03", 1000, { category: "groceries", items: [item("Biryani", 800, "dining"), item("Rice", 200, "groceries")] })];
    expect(caps(base({ targets, receipts }))[0].spent).toBe(800);
  });

  it("skips targets with an unknown category or no amount", () => {
    expect(caps(base({ targets: [{ id: "x", label: "?", category: "cars", amount: 100 }, { id: "y", label: "?", category: "dining", amount: 0 }] }))).toEqual([]);
  });
});

describe("moved", () => {
  const last = (count: number, each: number, category = "dining") => daily("2026-11", 1, count, each, category);

  it("needs 10 entries last month", () => {
    expect(moved(base({ receipts: [...last(9, 100), ...daily("2026-12", 1, 15, 300)] }))).toBeNull();
  });

  it("finds the category with the biggest same-day rise", () => {
    const receipts = [...last(20, 100), ...last(20, 50, "transport"), ...daily("2026-12", 1, 20, 300), ...daily("2026-12", 1, 20, 60, "transport")];
    const m = moved(base({ receipts }));
    expect(m).toMatchObject({ category: "dining", now: 6000, before: 2000, rise: 4000 });
  });

  it("stays quiet when nothing rose enough", () => {
    const receipts = [...last(20, 100), ...daily("2026-12", 1, 20, 105)];
    expect(moved(base({ receipts }))).toBeNull();
  });

  it("splits an item's rise into price and quantity when units match", () => {
    const tom = (d: string, amt: number, q: string) => bill(d, amt, { category: "vegetables", items: [item("Tomato", amt, "vegetables", q)] });
    const receipts = [
      ...last(10, 50, "other"),
      tom("2026-11-02", 40, "1 kg"),
      tom("2026-11-05", 40, "1 kg"),
      tom("2026-11-09", 40, "1 kg"),
      tom("2026-12-02", 120, "2 kg"),
      tom("2026-12-05", 120, "2 kg"),
      tom("2026-12-09", 120, "2 kg"),
    ];
    const m = moved(base({ today: "2026-12-10", receipts }))!;
    expect(m.category).toBe("vegetables");
    const t = m.items[0];
    expect(t).toMatchObject({ name: "Tomato", now: 360, before: 120, rise: 240 });
    // price ₹40 → ₹60 per kg over 6 kg = ₹120; quantity 3 → 6 kg at ₹40 = ₹120.
    expect(t.fromPrice).toBe(120);
    expect(t.fromQuantity).toBe(120);
    expect(t.fromPrice! + t.fromQuantity!).toBe(t.rise);
  });

  it("gives no split when units differ or a quantity is missing", () => {
    const tom = (d: string, amt: number, q: string | null) => bill(d, amt, { category: "vegetables", items: [item("Tomato", amt, "vegetables", q)] });
    const receipts = [
      ...last(10, 50, "other"),
      tom("2026-11-02", 40, "1 kg"),
      tom("2026-11-05", 40, "2 pcs"),
      tom("2026-11-09", 40, "1 kg"),
      tom("2026-12-02", 120, "2 kg"),
      tom("2026-12-05", 120, null),
      tom("2026-12-09", 120, "2 kg"),
    ];
    const t = moved(base({ today: "2026-12-10", receipts }))!.items[0];
    expect(t.fromPrice).toBeNull();
    expect(t.fromQuantity).toBeNull();
  });

  it("names no items with fewer than 3 itemised bills in either period", () => {
    const receipts = [
      ...last(12, 50, "dining"),
      ...daily("2026-12", 1, 10, 400, "dining"),
      bill("2026-12-03", 500, { category: "dining", items: [item("Biryani", 500, "dining")] }),
    ];
    expect(moved(base({ today: "2026-12-12", receipts }))!.items).toEqual([]);
  });

  it("never reports rent or bills as what moved", () => {
    const receipts = [...last(12, 100, "other"), bill("2026-12-05", 9000, { category: "rent" })];
    expect(moved(base({ receipts }))).toBeNull();
  });
});

describe("overpaid", () => {
  const veg = (d: string, amt: number, shop: string) => bill(d, amt, { merchant: shop, items: [item("Tomato", amt, "vegetables", "1 kg")] });

  it("adds up what was paid above the usual this month", () => {
    const receipts = [
      veg("2026-11-03", 30, "Rythu Bazaar"),
      veg("2026-11-10", 30, "Rythu Bazaar"),
      veg("2026-11-17", 30, "Rythu Bazaar"),
      veg("2026-12-03", 90, "Ratnadeep"),
      veg("2026-12-10", 90, "Ratnadeep"),
    ];
    const o = overpaid(base({ receipts }))!;
    expect(o.items).toBe(2);
    expect(o.total).toBe(120); // ₹60 more twice
    expect(o.top).toMatchObject({ name: "Tomato", paid: 90, usual: 30, per: "/kg", usualShop: "Rythu Bazaar" });
  });

  it("stays quiet under ₹100", () => {
    const receipts = [veg("2026-11-03", 30, "A"), veg("2026-11-10", 30, "A"), veg("2026-12-03", 60, "B")];
    expect(overpaid(base({ receipts }))).toBeNull();
  });

  it("uses older history but only flags this month's lines", () => {
    const history = [veg("2026-08-01", 30, "A"), veg("2026-08-09", 30, "A")];
    const receipts = [veg("2026-11-03", 200, "B"), veg("2026-12-03", 200, "B")];
    const o = overpaid(base({ receipts, history }))!;
    // Nov's line is flagged too, but only December's counts.
    expect(o.items).toBe(1);
    expect(o.total).toBe(170);
  });

  it("never flags a first purchase", () => {
    expect(overpaid(base({ receipts: [veg("2026-12-03", 900, "B")] }))).toBeNull();
  });
});

describe("whereItWent", () => {
  it("gives each category with last month's same-day figure", () => {
    const receipts = [bill("2026-11-05", 500, { category: "dining" }), bill("2026-11-25", 900, { category: "dining" }), bill("2026-12-05", 700, { category: "dining" })];
    expect(whereItWent(base({ receipts }))).toEqual([expect.objectContaining({ key: "dining", amount: 700, lastSameDay: 500 })]);
  });
});

describe("analyse and the note", () => {
  it("picks no driver on a good month and gives a quiet line, never criticism", () => {
    const receipts = [...daily("2026-11", 1, 20, 300), ...daily("2026-12", 1, 20, 250)];
    const f = analyse(base({ receipts, targets: [{ id: "t", label: "Dining", category: "dining", amount: 9000 }] }));
    expect(f.driver).toBeNull();
    expect(noteFacts(f)).toEqual([]);
    expect(plainNote(f)).toBe(quietNote(f));
    expect(plainNote(f)).toMatch(/^On track/);
  });

  it("puts budget trouble first, even when another finding is bigger", () => {
    // Pace short ₹4,200; dining cap over by ₹9,000 → the pace still leads.
    const f = analyse(base({ budget: 15000, receipts: daily("2026-12", 1, 20, 600), targets: [{ id: "t", label: "Dining", category: "dining", amount: 3000 }] }));
    expect(f.driver).toMatchObject({ kind: "runs_out", amount: 4200 });
  });

  it("otherwise picks the finding with the most rupees at stake", () => {
    // On track; dining over its cap by ₹9,000 and up ₹10,000 on last month → the rise wins.
    const receipts = [...daily("2026-11", 1, 20, 100), ...daily("2026-12", 1, 20, 600)];
    const f = analyse(base({ budget: 60000, receipts, targets: [{ id: "t", label: "Dining", category: "dining", amount: 3000 }] }));
    expect(f.pace.state).toBe("on_track");
    expect(f.driver).toMatchObject({ kind: "moved", amount: 10000 });
    const g = analyse(base({ budget: 60000, receipts, targets: [{ id: "t", label: "Dining", category: "dining", amount: 1000 }] }));
    expect(g.driver).toMatchObject({ kind: "cap", amount: 11000 });
  });

  it("every figure in the fallback note is one the note may use", () => {
    const receipts = [...daily("2026-11", 1, 20, 100), ...daily("2026-12", 1, 20, 600)];
    const f = analyse(base({ budget: 17000, setAside: 2000, receipts }));
    expect(f.driver?.kind).toBe("runs_out");
    const allowed = noteNumbers(noteFacts(f));
    const used = (plainNote(f).replace(/,/g, "").match(/\d+/g) ?? []).map(Number);
    expect(used.length).toBeGreaterThan(0);
    for (const x of used) expect(allowed.has(x)).toBe(true);
  });

  it("names months in the note's facts, never 'last month' alone", () => {
    const receipts = [...daily("2026-11", 1, 20, 100), ...daily("2026-12", 1, 20, 600)];
    const lines = noteFacts(analyse(base({ budget: 17000, receipts })));
    expect(lines.join(" ")).toMatch(/in December, against ₹2,000 in November up to the same date/);
  });

  it("counts bills, scans and bills without items", () => {
    const f = analyse(base({ receipts: [bill("2026-12-01", 10, { source: "photo", items: [item("A", 10, "other")] }), bill("2026-12-02", 20)] }));
    expect(f.counts).toEqual({ bills: 2, scanned: 1, withoutItems: 1, lastMonth: 0, repeatItems: 0 });
  });

  it("an empty account has nothing to say", () => {
    const f = analyse(base());
    expect(f.driver).toBeNull();
    expect(f.where).toEqual([]);
    expect(quietNote(f)).toBe("Nothing logged this month yet.");
  });
});

describe("smallOnes", () => {
  const chai = (d: string, amt = 20) => bill(d, amt, { category: "dining", items: [item("Chai", amt, "dining", "1")] });

  it("adds up a small habit and compares it with goal saving", () => {
    const s = smallOnes(base({ setAside: 4000, goalLabel: "Goa trip", receipts: [chai("2026-12-01"), chai("2026-12-02"), chai("2026-12-03"), chai("2026-12-04"), chai("2026-12-05")] }));
    const t = smallOnes(base({ setAside: 4000, goalLabel: "Goa trip", receipts: Array.from({ length: 20 }, (_, i) => chai(`2026-12-${String(i + 1).padStart(2, "0")}`)) }))!;
    expect(t).toMatchObject({ name: "Chai", count: 20, usual: 20, same: true, total: 400, goalPct: 10, goalLabel: "Goa trip" });
    expect(s).toBeNull(); // 5 × ₹20 = ₹100, under the ₹150 floor
  });

  it("needs 4 times and ₹150 in all", () => {
    const three = [chai("2026-12-01", 60), chai("2026-12-02", 60), chai("2026-12-03", 60)];
    expect(smallOnes(base({ receipts: three }))).toBeNull();
    const cheap = [1, 2, 3, 4].map((d) => chai(`2026-12-0${d}`, 10));
    expect(smallOnes(base({ receipts: cheap }))).toBeNull();
    const ok = [1, 2, 3, 4].map((d) => chai(`2026-12-0${d}`, 40));
    expect(smallOnes(base({ setAside: 4000, goalLabel: "Goa", receipts: ok }))).toMatchObject({ count: 4, total: 160, goalPct: 4, goalLabel: "Goa" });
  });

  it("leaves needs and bigger spends out", () => {
    const veg = [1, 2, 3, 4, 5].map((d) => bill(`2026-12-0${d}`, 60, { items: [item("Tomato", 60, "vegetables", "1 kg")] }));
    const meals = [1, 2, 3, 4].map((d) => bill(`2026-12-0${d}`, 280, { items: [item("Biryani", 280, "dining", "1")] }));
    expect(smallOnes(base({ receipts: [...veg, ...meals] }))).toBeNull();
  });

  it("groups item-less bills by shop, and says when prices varied", () => {
    const snacks = [30, 40, 50, 40].map((a, i) => bill(`2026-12-0${i + 1}`, a, { category: "dining", merchant: "Bakery" }));
    expect(smallOnes(base({ receipts: snacks }))).toMatchObject({ name: "Bakery", count: 4, usual: 40, same: false, total: 160, goalPct: null });
  });
});

describe("priceCreep", () => {
  const oil = (d: string, amt: number) => bill(d, amt, { items: [item("Sunflower oil", amt, "groceries", "1 L")] });

  it("finds a price that rose month on month", () => {
    const c = priceCreep(base({ receipts: [oil("2026-11-01", 156), oil("2026-12-01", 168)], history: [oil("2026-10-01", 145)] }))!;
    expect(c).toMatchObject({ name: "Sunflower oil", per: "/L", first: { month: "2026-10-01", price: 145 }, latest: { month: "2026-12-01", price: 168 }, pct: 16 });
    expect(c.series.map((x) => x.price)).toEqual([145, 156, 168]);
  });

  it("needs 3 buys over 45 days and a 15% rise", () => {
    expect(priceCreep(base({ receipts: [oil("2026-11-20", 145), oil("2026-12-01", 150), oil("2026-12-10", 200)] }))).toBeNull(); // 20 days
    expect(priceCreep(base({ receipts: [oil("2026-10-01", 145), oil("2026-12-01", 168)] }))).toBeNull(); // 2 buys
    expect(priceCreep(base({ receipts: [oil("2026-10-01", 145), oil("2026-11-01", 150), oil("2026-12-01", 160)] }))).toBeNull(); // +10%
  });

  it("uses each month's median, so one odd bill isn't a trend", () => {
    const rs = [oil("2026-10-01", 145), oil("2026-12-01", 146), oil("2026-12-05", 147), oil("2026-12-09", 210)];
    expect(priceCreep(base({ receipts: rs }))).toBeNull();
  });

  it("compares per unit and ignores items not bought lately", () => {
    const half = bill("2026-12-01", 90, { items: [item("Sunflower oil", 90, "groceries", "500 ml")] }); // ₹180/L
    expect(priceCreep(base({ receipts: [oil("2026-09-01", 145), oil("2026-10-01", 150), half] }))?.latest.price).toBe(180);
    expect(priceCreep(base({ receipts: [oil("2026-07-01", 100), oil("2026-08-01", 120), oil("2026-09-01", 150)] }))).toBeNull();
  });
});

describe("a finished month", () => {
  it("has no forecast and says how it ended", () => {
    const receipts = [...daily("2026-11", 1, 30, 600)];
    const f = analyse(base({ today: "2026-11-30", budget: 17000, closed: true, receipts, targets: [{ id: "t", label: "Dining", category: "dining", amount: 20000 }] }));
    expect(f.pace.state).toBe("closed");
    expect(f.pace.projectedShort).toBe(1000);
    expect(f.caps[0].state).toBe("inside");
    expect(f.driver).toMatchObject({ kind: "over_budget", amount: 1000 });
    expect(plainNote(f)).toMatch(/^November ended ₹1,000 over/);
  });

  it("is quiet when it ended inside", () => {
    const f = analyse(base({ today: "2026-11-30", budget: 30000, closed: true, receipts: daily("2026-11", 1, 30, 600) }));
    expect(f.driver).toBeNull();
    expect(quietNote(f)).toMatch(/^The month ended ₹12,000 inside what you could spend/);
  });
});

describe("overpaid others", () => {
  it("lists the other items that cost more", () => {
    const line = (d: string, name: string, amt: number, shop: string) => bill(d, amt, { merchant: shop, items: [item(name, amt, "vegetables", "1 kg")] });
    const receipts = [
      line("2026-11-02", "Tomato", 30, "A"), line("2026-11-09", "Tomato", 30, "A"),
      line("2026-11-02", "Onion", 30, "A"), line("2026-11-09", "Onion", 30, "A"),
      line("2026-12-03", "Tomato", 120, "B"), line("2026-12-03", "Onion", 60, "B"),
    ];
    const o = overpaid(base({ receipts }))!;
    expect(o.top.name).toBe("Tomato");
    expect(o.others).toEqual(["Onion"]);
  });
});

// The Telugu note once said different things from the English: it dropped
// "₹377 short" and added "8 Swiggy orders". It is now a rewrite of the English
// and must carry exactly its figures.
describe("sameFigures", () => {
  const en = "Your money runs out around the 29th, about ₹377 short. Dining is up: ₹2,852 against ₹1,616.";
  it("accepts the same figures in another script and order", () => {
    expect(sameFigures(en, "29వ తేదీకి డబ్బులు అయిపోతాయి, సుమారు ₹377 తక్కువ. డైనింగ్ ₹1,616 నుండి ₹2,852 కి పెరిగింది.")).toBe(true);
    expect(sameFigures(en, "२९ तारीख तक पैसे खत्म, ₹३७७ कम। ₹२,८५२ बनाम ₹१,६१६।")).toBe(true); // Devanagari digits
  });
  it("rejects a dropped figure", () => {
    expect(sameFigures(en, "29వ తేదీకి డబ్బులు అయిపోతాయి. డైనింగ్ ₹1,616 నుండి ₹2,852 కి పెరిగింది.")).toBe(false);
  });
  it("rejects an added figure", () => {
    expect(sameFigures(en, "29వ తేదీ, ₹377 తక్కువ. ₹2,852 vs ₹1,616, 8 Swiggy ఆర్డర్లు.")).toBe(false);
  });
  it("rejects a changed figure", () => {
    expect(sameFigures(en, "29వ తేదీ, ₹380 తక్కువ. ₹2,852 vs ₹1,616.")).toBe(false);
  });
});
