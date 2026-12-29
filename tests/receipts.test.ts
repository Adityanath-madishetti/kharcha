import { describe, expect, it } from "vitest";
import { cleanDraft, shownTotal } from "@/lib/receipts";

// The server never trusts the client with money: everything is re-validated.
describe("cleanDraft", () => {
  it("keeps a normal draft", () => {
    const c = cleanDraft({ merchant: " Ravi Stores ", date: "2026-12-26", total: 120.456, items: [{ name: "Tomato", amount: 40 }] });
    expect(c).toMatchObject({ merchant: "Ravi Stores", date: "2026-12-26", total: 120.46 });
    expect(c.items).toEqual([
      { position: 0, description: "Tomato", description_en: null, normalized_name: null, quantity: null, unit_price: null, amount: 40, category: null },
    ]);
  });
  it("drops negative, NaN, Infinity and string amounts", () => {
    for (const total of [-5, NaN, Infinity, "100" as unknown as number]) {
      expect(cleanDraft({ total }).total).toBeNull();
    }
    expect(cleanDraft({ total: 10, items: [{ name: "x", amount: -3 }] }).items[0].amount).toBeNull();
  });
  it("rejects dates that aren't YYYY-MM-DD", () => {
    for (const date of ["26/12/2026", "2026-12-26T00:00:00Z", "'; drop table receipts;--"]) {
      expect(cleanDraft({ total: 1, date }).date).toBeNull();
    }
  });
  it("skips nameless items and caps the count and lengths", () => {
    const items = Array.from({ length: 250 }, (_, i) => ({ name: i % 2 ? "a".repeat(500) : "  ", amount: 1 }));
    const c = cleanDraft({ total: 1, items });
    expect(c.items.length).toBe(125);
    expect(c.items[0].description.length).toBe(200);
  });
  it("survives junk input", () => {
    expect(() => cleanDraft({ items: "nope" as never, merchant: 42 as never })).not.toThrow();
    expect(cleanDraft({ items: "nope" as never }).items).toEqual([]);
  });
  it("keeps English beside the original and derives the matching key", () => {
    const c = cleanDraft({ total: 320, merchant: "వెంకటేశ్వర కిరాణా", merchant_en: "Venkateswara Kirana", items: [{ name: "బియ్యం", name_en: " Rice ", amount: 320, category: "groceries" }] });
    expect(c.merchant).toBe("వెంకటేశ్వర కిరాణా");
    expect(c.merchant_en).toBe("Venkateswara Kirana");
    expect(c.items[0]).toMatchObject({ description: "బియ్యం", description_en: "Rice", normalized_name: "rice", category: "groceries" });
    expect(c.category).toBe("groceries");
  });
  it("drops categories outside the fixed list", () => {
    const c = cleanDraft({ total: 10, category: "'; drop table", items: [{ name: "x", amount: 10, category: "nonsense" }] });
    expect(c.items[0].category).toBeNull();
    expect(c.category).toBe("other");
  });
  it("uses the user's category for a total-only entry", () => {
    expect(cleanDraft({ total: 40, category: "transport" }).category).toBe("transport");
  });
});

// Add -> Type it: the Total used to stay empty ("0") after adding Tomato ₹60 + Onion ₹60.
describe("shownTotal", () => {
  it("follows the items while no total is typed", () => {
    expect(shownTotal("", true, 120)).toBe("120");
    expect(shownTotal("  ", true, 60.5)).toBe("60.5");
  });
  it("stays empty with no priced items", () => {
    expect(shownTotal("", true, 0)).toBe("");
  });
  it("keeps a total the person typed", () => {
    expect(shownTotal("150", true, 120)).toBe("150");
  });
  it("never fills a scanned bill or an edit", () => {
    expect(shownTotal("", false, 120)).toBe("");
    expect(shownTotal("780", false, 120)).toBe("780");
  });
});
