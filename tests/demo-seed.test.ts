import { describe, expect, it } from "vitest";
import { buildDemoSeed, DEMO_BUDGET, withFreshIds } from "@/lib/demo-seed";
import { analyse, noteFacts, noteNumbers, plainNote, quietNote, type AReceipt } from "@/lib/analysis";
import { summarize, type KnowledgeRow } from "@/lib/knowledge";
import { isCategory } from "@/lib/categories";

function findings(today: string, closedAt?: string) {
  const s = buildDemoSeed(closedAt ?? today);
  const k = summarize(s.knowledge as unknown as KnowledgeRow[], today);
  const receipts: AReceipt[] = s.receipts.map((x) => ({
    id: x.id, date: x.receipt_date, createdAt: x.created_at, total: x.total, category: x.category, merchant: x.merchant_en,
    source: x.source, fromKnowledge: !!x.raw?.from_knowledge,
    items: x.items.map((i) => ({ key: i.normalized_name, name: i.description_en, amount: i.amount, quantity: i.quantity, category: i.category })),
  }));
  const targets = s.knowledge.filter((x) => x.kind === "target").map((x) => ({ id: x.id, label: x.label, category: x.category!, amount: x.amount! }));
  if (closedAt) return analyse({ today, budget: DEMO_BUDGET, committed: 0, setAside: k.setAside, goalLabel: "Goa trip", targets, receipts, closed: true });
  return analyse({ today, budget: DEMO_BUDGET, committed: k.committed, setAside: k.setAside, goalLabel: "Goa trip", targets, receipts });
}

describe("demo seed", () => {
  it("is the same every time for the same day", () => {
    expect(buildDemoSeed("2026-12-28")).toEqual(buildDemoSeed("2026-12-28"));
  });

  it("gives every Analysis card something to say late in the month", () => {
    const f = findings("2026-12-28");
    expect(f.pace.state).toBe("runs_out");
    expect(f.pace.goalAtRisk).toBeGreaterThan(0);
    expect(f.caps.find((c) => c.category === "dining")?.state).toBe("pace_over");
    expect(f.moved?.category).toBe("dining");
    expect(f.moved?.items[0].fromQuantity).toBeGreaterThan(0);
    expect(f.overpaid?.top).toMatchObject({ name: "Tomato", usualShop: "Rythu Bazaar" });
    expect(f.driver?.kind).toBe("runs_out");
    expect(f.small).toMatchObject({ name: "Chai", usual: 20, same: true, goalLabel: "Goa trip" });
    expect(f.creep).toMatchObject({ name: "Sunflower oil", per: "/L", pct: 16 });
  });

  it("stays honest early in the month", () => {
    expect(findings("2027-01-04").pace.state).toBe("early");
  });

  it("keeps only data the database accepts, and nothing dated after today", () => {
    for (const today of ["2026-12-28", "2027-01-01", "2027-03-31"]) {
      const s = buildDemoSeed(today);
      const ids = new Set([...s.receipts.map((r) => r.id), ...s.knowledge.map((k) => k.id)]);
      expect(ids.size).toBe(s.receipts.length + s.knowledge.length);
      for (const r of s.receipts) {
        expect(r.receipt_date <= today).toBe(true);
        expect(isCategory(r.category)).toBe(true);
        expect(["photo", "voice", "manual"]).toContain(r.source);
        expect(r.total).toBeGreaterThanOrEqual(0);
        for (const i of r.items) expect(isCategory(i.category)).toBe(true);
      }
      for (const b of s.budgets) expect(b.month.endsWith("-01")).toBe(true);
    }
  });

  it("marks rent paid only once its day has come", () => {
    expect(buildDemoSeed("2026-12-04").knowledge.find((k) => k.label === "Rent")?.paid_month).toBeNull();
    expect(buildDemoSeed("2026-12-05").knowledge.find((k) => k.label === "Rent")?.paid_month).toBe("2026-12-01");
  });
});

describe("withFreshIds (demo mode: one copy per guest)", () => {
  const base = buildDemoSeed("2026-12-28");
  let n = 0;
  const fresh = withFreshIds(base, () => `id-${++n}`);
  const ids = (s: typeof base) => [...s.knowledge.map((k) => k.id), ...s.receipts.map((r) => r.id)];

  it("shares no id with the base seed or with a second copy", () => {
    const again = withFreshIds(base, () => crypto.randomUUID());
    const a = new Set(ids(fresh));
    expect(a.size).toBe(ids(base).length);
    for (const id of ids(base)) expect(a.has(id)).toBe(false);
    for (const id of ids(again)) expect(a.has(id)).toBe(false);
  });

  it("keeps Mark-paid bills pointing at their commitment", () => {
    const linked = fresh.receipts.filter((r) => typeof r.raw?.from_knowledge === "string");
    expect(linked.length).toBeGreaterThan(0);
    const kIds = new Set(fresh.knowledge.map((k) => k.id));
    for (const r of linked) expect(kIds.has(r.raw!.from_knowledge as string)).toBe(true);
    const rent = fresh.knowledge.find((k) => k.label === "Rent")!;
    expect(linked.filter((r) => r.merchant === "Rent").every((r) => r.raw!.from_knowledge === rent.id)).toBe(true);
  });

  it("changes nothing else and leaves the base seed untouched", () => {
    const strip = (s: typeof base) => ({
      budgets: s.budgets,
      knowledge: s.knowledge.map(({ id, ...k }) => (void id, k)),
      receipts: s.receipts.map(({ id, raw, ...r }) => (void id, { ...r, raw: raw && { ...raw, from_knowledge: raw.from_knowledge ? "x" : undefined } })),
    });
    expect(strip(fresh)).toEqual(strip(base));
    expect(base).toEqual(buildDemoSeed("2026-12-28"));
  });
});

describe("what moved tells the shop story (review, Dec 28)", () => {
  const f = findings("2026-12-28");
  it("dining rose because of more Swiggy orders at the same price, plus fees", () => {
    expect(f.moved).toMatchObject({ category: "dining", now: 2852, before: 1616, rise: 1236 });
    expect(f.moved?.shop).toEqual({ name: "Swiggy", billsNow: 8, billsBefore: 4, avgNow: 309, avgBefore: 309 });
    expect(f.moved?.fees).toEqual({ now: 392, before: 196 });
  });
  it("the note's facts carry the shop and fee lines, and their numbers are allowed", () => {
    const lines = noteFacts(f);
    // A budget note: the rise is one line, with the shop behind it.
    expect(lines).toHaveLength(4);
    expect(lines[3]).toMatch(/mostly from 8 Swiggy orders against 4, at about ₹309 each both times/);
    expect(noteNumbers(lines).has(309)).toBe(true);
  });
  it("overpaid counts purchases, not items", () => {
    expect(f.overpaid?.items).toBe(3);
    expect(f.driver?.kind).toBe("runs_out");
  });
});

describe("a good finished month stays quiet (November)", () => {
  const f = findings("2026-11-30", "2026-12-28");
  it("ended inside the budget with day-to-day spending down, so no note driver", () => {
    expect(f.pace.state).toBe("closed");
    expect(f.pace.projectedShort).toBeNull();
    expect(f.pace.flexSpent).toBeLessThan(f.pace.lastSameDay!);
    expect(f.driver).toBeNull();
    expect(plainNote(f)).toBe(quietNote(f));
    expect(quietNote(f)).toMatch(/^The month ended ₹[\d,]+ inside what you could spend/);
  });
});
