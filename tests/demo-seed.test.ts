import { describe, expect, it } from "vitest";
import { buildDemoSeed, DEMO_BUDGET } from "@/lib/demo-seed";
import { analyse, type AReceipt } from "@/lib/analysis";
import { summarize, type KnowledgeRow } from "@/lib/knowledge";
import { isCategory } from "@/lib/categories";

function findings(today: string) {
  const s = buildDemoSeed(today);
  const k = summarize(s.knowledge as unknown as KnowledgeRow[], today);
  const receipts: AReceipt[] = s.receipts.map((x) => ({
    id: x.id, date: x.receipt_date, createdAt: x.created_at, total: x.total, category: x.category, merchant: x.merchant_en,
    source: x.source, fromKnowledge: !!x.raw?.from_knowledge,
    items: x.items.map((i) => ({ key: i.normalized_name, name: i.description_en, amount: i.amount, quantity: i.quantity, category: i.category })),
  }));
  const targets = s.knowledge.filter((x) => x.kind === "target").map((x) => ({ id: x.id, label: x.label, category: x.category!, amount: x.amount! }));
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
