import { describe, expect, it } from "vitest";
import { isCategory, mainCategory, spendByCategory } from "@/lib/categories";

describe("mainCategory", () => {
  it("picks the category with the most spend", () => {
    expect(mainCategory([{ category: "groceries", amount: 300 }, { category: "shopping", amount: 120 }, { category: "shopping", amount: 100 }])).toBe("groceries");
  });
  it("uses the bill-level choice when items have none", () => {
    expect(mainCategory([], "transport")).toBe("transport");
    expect(mainCategory([{ category: null, amount: 50 }], "fuel")).toBe("fuel");
  });
  it("never returns an unknown key", () => {
    expect(mainCategory([{ category: "hacked", amount: 999 }], "also-bad")).toBe("other");
  });
});

describe("spendByCategory", () => {
  const sum = (rows: { amount: number }[]) => Math.round(rows.reduce((s, r) => s + r.amount, 0) * 100) / 100;

  it("adds up exactly to what was spent, tax included", () => {
    const receipts = [
      // ₹88 of tax not on any item goes to the bill's main category.
      { total: 1848, category: null, line_items: [{ amount: 1500, category: "groceries" }, { amount: 260, category: "shopping" }] },
      { total: 40, category: "transport", line_items: [] },
      { total: 389, category: "dining", line_items: [{ amount: 389, category: "dining" }] },
    ];
    const out = spendByCategory(receipts);
    expect(sum(out)).toBe(1848 + 40 + 389);
    expect(out.find((c) => c.key === "groceries")?.amount).toBe(1588);
  });
  it("takes a discount back from the main category", () => {
    const out = spendByCategory([{ total: 90, category: null, line_items: [{ amount: 100, category: "groceries" }] }]);
    expect(out).toEqual([expect.objectContaining({ key: "groceries", amount: 90 })]);
  });
  it("puts uncategorised items under the bill's main category", () => {
    const out = spendByCategory([{ total: 100, category: "health", line_items: [{ amount: 100, category: null }] }]);
    expect(out[0]).toMatchObject({ key: "health", amount: 100 });
  });
  it("sorts biggest first and drops empty categories", () => {
    const out = spendByCategory([
      { total: 10, category: "fuel", line_items: [] },
      { total: 500, category: "rent", line_items: [] },
      { total: 0, category: "health", line_items: [] },
    ]);
    expect(out.map((c) => c.key)).toEqual(["rent", "fuel"]);
  });
});

describe("isCategory", () => {
  it("accepts only the fixed list", () => {
    expect(isCategory("groceries")).toBe(true);
    expect(isCategory("Groceries")).toBe(false);
    expect(isCategory(undefined)).toBe(false);
  });
});
