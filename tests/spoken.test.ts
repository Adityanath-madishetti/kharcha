import { describe, expect, it } from "vitest";
import { spokenDraft, spokenNumbers, SPOKEN_RULES } from "@/lib/spoken";

const TODAY = "2026-12-28";
const rec = (o: unknown) => JSON.stringify(o);

describe("spokenNumbers", () => {
  it("reads digits, commas, decimals and Indic digits", () => {
    expect([...spokenNumbers("టమాటాలు 2 కిలోలు ₹80, rent 1,200 and 12.50")]).toEqual([2, 80, 1200, 12.5]);
    expect(spokenNumbers("౮౦ రూపాయలు").has(80)).toBe(true);
    expect(spokenNumbers("no numbers here").size).toBe(0);
  });
});

describe("spokenDraft", () => {
  const heard = "రైతు బజార్లో టమాటాలు 2 కిలోలు ₹80, ఉల్లిపాయలు 1 కిలో ₹40, కొత్తిమీర ₹10.";
  const output = rec({
    merchant: "రైతు బజార్",
    merchant_en: "Rythu Bazar",
    days_ago: 0,
    items: [
      { name: "టమాటాలు", name_en: "Tomatoes", quantity: "2 కిలోలు", amount: 80, category: "groceries" },
      { name: "ఉల్లిపాయలు", name_en: "Onions", quantity: "1 కిలో", amount: 40, category: "groceries" },
      { name: "కొత్తిమీర", name_en: "Coriander", quantity: null, amount: 10, category: "groceries" },
    ],
    total: null,
  });

  it("turns the live Telugu spike into a draft, total worked out in code", () => {
    const r = spokenDraft(output, heard, TODAY)!;
    expect(r.dropped).toBe(0);
    expect(r.draft).toMatchObject({ source_type: "spoken", date: TODAY, merchant: "రైతు బజార్", merchant_en: "Rythu Bazar", total: 130 });
    expect(r.draft.items).toHaveLength(3);
    expect(r.draft.items![0]).toEqual({ name: "టమాటాలు", name_en: "Tomatoes", quantity: "2 కిలోలు", amount: 80, category: "groceries" });
    expect(r.draft.items![2].quantity).toBeUndefined();
  });

  it("drops an amount the person never said", () => {
    const bad = rec({ merchant: "Auto", items: [{ name: "Auto fare", name_en: "Auto fare", amount: 400 }], total: 400 });
    const r = spokenDraft(bad, "auto forty rupees", TODAY)!;
    expect(r.draft.items![0].amount).toBeUndefined();
    expect(r.draft.total).toBeUndefined();
    expect(r.dropped).toBe(2);
  });

  it("keeps a said total even when it differs from the lines (the form shows the gap)", () => {
    const o = rec({ items: [{ name: "Milk", amount: 30 }, { name: "Bread", amount: 40 }], total: 100 });
    expect(spokenDraft(o, "milk 30 bread 40 total 100", TODAY)!.draft.total).toBe(100);
  });

  it("leaves the total empty when a line has no amount", () => {
    const o = rec({ items: [{ name: "Milk", amount: 30 }, { name: "Bread", amount: null }], total: null });
    expect(spokenDraft(o, "milk 30 and bread", TODAY)!.draft.total).toBeUndefined();
  });

  it("uses a single line's amount as the total", () => {
    const o = rec({ merchant: "Swiggy", items: [{ name: "Biryani", name_en: "Biryani", amount: 320, category: "dining" }], total: null });
    const r = spokenDraft(o, "Swiggy biryani 320 rupees", TODAY)!;
    expect(r.draft.total).toBe(320);
    expect(r.draft.items![0].name_en).toBeUndefined(); // same as the name: not repeated
  });

  it("dates the bill from days_ago, and ignores nonsense values", () => {
    const o = (d: unknown) => rec({ days_ago: d, items: [{ name: "Auto", amount: 60 }] });
    expect(spokenDraft(o(1), "कल ऑटो में 60 रुपये", TODAY)!.draft.date).toBe("2026-12-27");
    expect(spokenDraft(o(28), "60", TODAY)!.draft.date).toBe("2026-11-30");
    for (const bad of [-1, 2.5, 400, "1", null]) expect(spokenDraft(o(bad), "60", TODAY)!.draft.date).toBe(TODAY);
  });

  it("accepts amounts written as strings, rejects zero, negatives and huge figures", () => {
    const o = rec({ items: [{ name: "A", amount: "₹1,200" }, { name: "B", amount: 0 }, { name: "C", amount: -5 }, { name: "D", amount: 1e12 }] });
    const items = spokenDraft(o, "1200 0 5 1000000000000", TODAY)!.draft.items!;
    expect(items.map((i) => i.amount)).toEqual([1200, undefined, undefined, undefined]);
  });

  it("drops unknown categories and the string 'null'", () => {
    const o = rec({ merchant: "null", items: [{ name: "Thing", name_en: "null", amount: 50, category: "luxury" }] });
    const r = spokenDraft(o, "thing 50", TODAY)!;
    expect(r.draft.merchant).toBe("Thing"); // no shop said: named after what it was for
    expect(r.draft.merchant_en).toBeUndefined();
    expect(r.draft.items![0]).toEqual({ name: "Thing", amount: 50 });
  });

  it("falls back to the English name, and skips nameless lines", () => {
    const o = rec({ items: [{ name: "", name_en: "Petrol", amount: 500 }, { amount: 20 }, "junk", null] });
    const r = spokenDraft(o, "petrol 500 and 20", TODAY)!;
    expect(r.draft.items).toEqual([{ name: "Petrol", amount: 500 }]);
  });

  it("finds the JSON inside surrounding text", () => {
    const r = spokenDraft(`Here you go:\n${rec({ items: [{ name: "Tea", amount: 15 }] })}\nDone.`, "tea 15", TODAY);
    expect(r?.draft.total).toBe(15);
  });

  it("returns null when there is nothing to use", () => {
    expect(spokenDraft(null, "hello", TODAY)).toBeNull();
    expect(spokenDraft("not json", "hello", TODAY)).toBeNull();
    expect(spokenDraft("[1,2]", "hello", TODAY)).toBeNull();
    expect(spokenDraft(rec({ merchant: null, items: [], total: null }), "hello", TODAY)).toBeNull();
  });

  it("keeps a shop with no price, so the user can fill the amount in", () => {
    const r = spokenDraft(rec({ merchant: "Ratnadeep", items: [], total: null }), "Ratnadeep lo konnanu", TODAY)!;
    expect(r.draft).toMatchObject({ merchant: "Ratnadeep", items: [] });
    expect(r.draft.total).toBeUndefined();
  });

  it("names a shopless entry after its first item, English beside it", () => {
    const o = rec({ merchant: null, days_ago: 1, items: [{ name: "ఆటో", name_en: "Auto fare", amount: 60, category: "transport" }] });
    const r = spokenDraft(o, "నిన్న ఆటోకి ₹60 ఇచ్చాను.", TODAY)!;
    expect(r.draft).toMatchObject({ merchant: "ఆటో", merchant_en: "Auto fare", total: 60, date: "2026-12-27" });
  });

  it("drops amounts Dictate converted from number words it left in the text", () => {
    // Seen live before the digits rule: heard kept "ఎనభై", the record said 80.
    const o = rec({ merchant: "రైతు బజార్", items: [{ name: "టమాటాలు", amount: 80 }, { name: "ఉల్లిపాయలు", amount: 40 }] });
    const r = spokenDraft(o, "రైతు బజార్‌లో టమాటాలు ఎనభై రూపాయలు, ఉల్లిపాయలు నలభై", TODAY)!;
    expect(r.dropped).toBe(2);
    expect(r.draft.items!.every((i) => i.amount === undefined)).toBe(true);
    expect(r.draft.total).toBeUndefined();
  });

  it("caps the number of lines", () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ name: `Item ${i}`, amount: 10 }));
    expect(spokenDraft(rec({ items }), "10", TODAY)!.draft.items).toHaveLength(20);
  });

  it("lists every category key in the rules sent to Dictate", () => {
    for (const k of ["groceries", "dining", "transport", "other"]) expect(SPOKEN_RULES).toContain(k);
  });
});
