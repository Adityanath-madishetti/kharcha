import { describe, expect, it } from "vitest";
import { cleanDraft } from "@/lib/receipts";

// The server never trusts the client with money: everything is re-validated.
describe("cleanDraft", () => {
  it("keeps a normal draft", () => {
    const c = cleanDraft({ merchant: " Ravi Stores ", date: "2026-12-26", total: 120.456, items: [{ name: "Tomato", amount: 40 }] });
    expect(c).toMatchObject({ merchant: "Ravi Stores", date: "2026-12-26", total: 120.46 });
    expect(c.items).toEqual([{ position: 0, description: "Tomato", quantity: null, unit_price: null, amount: 40 }]);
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
});
