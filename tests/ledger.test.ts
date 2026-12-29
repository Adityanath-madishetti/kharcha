import { describe, expect, it } from "vitest";
import { chargeKind, checkBill, findBills, itemPrices, pickBill, spendingSummary, type LBill, type LItem } from "@/lib/ledger";
import { pageHref, safeAppHref } from "@/lib/plan-pages";
import { numbersIn, soundPrefix } from "@/lib/ask";

const item = (name: string, amount: number | null, quantity: string | null = null, key: string | null = name.toLowerCase(), original = name, category: string | null = null): LItem => ({ name, original, key, quantity, unitPrice: null, amount, category });
let n = 0;
const bill = (date: string, shop: string | null, total: number, items: LItem[] = [], category = "groceries", shopOriginal: string | null = shop): LBill => ({ id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, date, shop, shopOriginal, total, category, source: "photo", items });

const swiggy1 = bill("2026-11-06", "Swiggy", 329, [item("Biryani", 280), item("Delivery fee", 39, null, null), item("Platform fee", 10, null, null)], "dining");
const swiggy2 = bill("2026-12-27", "Swiggy", 289, [item("Paneer Butter Masala", 240), item("Delivery fee", 39, null, null), item("Platform fee", 10, null, null)], "dining");
const rythu1 = bill("2026-12-10", "Rythu Bazaar", 94, [item("Tomato", 34, "1 kg", "tomato", "టమాటా", "vegetables"), item("Onion", 60, "2 kg", "onion", "ఉల్లిపాయలు", "vegetables")], "vegetables", "రైతు బజార్");
const rythu2 = bill("2026-12-17", "Rythu Bazaar", 34, [item("Tomato", 34, "1 kg", "tomato", "టమాటా", "vegetables")], "vegetables");
const ratna = bill("2026-12-22", "Ratnadeep Supermarket", 176, [item("Tomato", 116, "2 kg", "tomato", "Tomato", "vegetables"), item("Banana", 60, "1 dozen", "banana", "Banana", "vegetables")], "vegetables");
const auto = bill("2026-12-20", "Auto", 80, [], "transport");
const all = [swiggy1, swiggy2, rythu1, rythu2, ratna, auto];

describe("findBills", () => {
  it("finds a shop's bills in a date range, newest first, with the total", () => {
    const r = findBills(all, { shop: "swiggy", from: "2026-11-01", to: "2026-11-30" });
    expect(r.count).toBe(1);
    expect(r.total_of_these_bills).toBe(329);
    expect(r.bills[0].shop).toBe("Swiggy");
  });
  it("finds bills by item, plural or singular, and adds up only the matching items", () => {
    const r = findBills(all, { item: "tomatoes" });
    expect(r.count).toBe(3);
    expect(r.bills.map((b) => b.date)).toEqual(["2026-12-22", "2026-12-17", "2026-12-10"]);
    expect(r.total_of_matching_items).toBe(184);
  });
  it("matches the original script too", () => {
    expect(findBills(all, { item: "టమాటా" }).count).toBe(2);
    expect(findBills(all, { shop: "రైతు" }).count).toBe(1);
  });
  it("filters by category, including line-item categories", () => {
    expect(findBills(all, { category: "vegetables" }).count).toBe(3);
    expect(findBills(all, { category: "transport" }).count).toBe(1);
  });
  it("finds nothing without failing", () => {
    const r = findBills(all, { shop: "Zomato" });
    expect(r).toMatchObject({ count: 0, total_of_these_bills: 0, bills: [], first_date: null });
  });
  it("lists at most the limit and says how many more", () => {
    const r = findBills(all, {}, 2);
    expect(r.bills).toHaveLength(2);
    expect(r.more_not_listed).toBe(4);
  });
});

describe("spendingSummary", () => {
  it("groups by shop, biggest first", () => {
    const r = spendingSummary(all, { by: "shop", from: "2026-12-01", to: "2026-12-31" });
    expect(r.total).toBe(673);
    expect(r.groups[0]).toEqual({ name: "Swiggy", amount: 289, times: 1 });
  });
  it("groups by month in date order", () => {
    const r = spendingSummary(all, { by: "month" });
    expect(r.groups.map((g) => g.name)).toEqual(["2026-11", "2026-12"]);
    expect(r.groups[0].amount).toBe(329);
  });
  it("groups by item from line items", () => {
    const r = spendingSummary(all, { by: "item", category: "vegetables" });
    expect(r.groups[0]).toEqual({ name: "tomato", amount: 184, times: 3 });
  });
  it("groups by category with labels", () => {
    const r = spendingSummary(all, { by: "category", from: "2026-12-01" });
    expect(r.groups.map((g) => g.name)).toContain("Transport");
  });
  it("groups by weekday", () => {
    const r = spendingSummary([auto], { by: "weekday" });
    expect(r.groups[0].name).toBe("Sunday"); // 20 Dec 2026
  });
});

describe("itemPrices", () => {
  it("gives the price per kg at each shop, cheapest first", () => {
    const r = itemPrices(all, "tomato");
    expect(r.times_bought).toBe(3);
    expect(r.by_shop_cheapest_first.map((s) => [s.shop, s.usual_price_per_unit, s.unit])).toEqual([
      ["Rythu Bazaar", 34, "kg"],
      ["Ratnadeep Supermarket", 58, "kg"],
    ]);
    expect(r.purchases[0]).toMatchObject({ date: "2026-12-22", paid: 116, per_unit: 58 });
  });
  it("returns nothing for an item never bought", () => {
    expect(itemPrices(all, "saffron")).toMatchObject({ times_bought: 0, purchases: [], by_shop_cheapest_first: [] });
  });
});

describe("checkBill", () => {
  it("says the lines add up, and lists delivery and platform fees with their share", () => {
    const r = checkBill(swiggy2, all);
    expect(r.findings[0]).toMatchObject({ kind: "adds_up", warn: false });
    const fees = r.findings.filter((f) => f.kind === "charge");
    expect(fees.map((f) => f.text)).toEqual(["Delivery fee: ₹39 (16.3% of the items).", "Platform or handling fee: Platform fee, ₹10 (4.2% of the items)."]);
    expect(fees[1].warn).toBe(true);
  });
  it("never repeats a fee's name as its label (Plan chat showed \"Delivery fee: Delivery fee\")", () => {
    const b = bill("2026-12-02", "Zomato", 360, [item("Thali", 300), item(" delivery  FEE ", 40, null, null), item("Packing charges", 20, null, null)], "dining");
    const texts = checkBill(b, [b]).findings.filter((f) => f.kind === "charge").map((f) => f.text);
    expect(texts).toEqual(["Delivery fee: ₹40 (13.3% of the items).", "Packaging: Packing charges, ₹20 (6.7% of the items)."]);
  });
  it("catches a total that doesn't match the lines", () => {
    const b = bill("2026-12-01", "Kirana", 500, [item("Rice", 300), item("Dal", 150)]);
    expect(checkBill(b, [b]).findings[0]).toMatchObject({ kind: "total_mismatch", warn: true, text: "The items add up to ₹450, but the bill's total is ₹500: ₹50 more than the items." });
  });
  it("takes a discount line off before comparing", () => {
    const b = bill("2026-12-01", "Kirana", 400, [item("Rice", 450), item("Discount", 50, null, null)]);
    expect(checkBill(b, [b]).findings[0].kind).toBe("adds_up");
  });
  it("flags a repeated line, a service charge and unequal CGST/SGST", () => {
    const b = bill("2026-12-01", "Cafe", 650, [item("Coffee", 150), item("Coffee", 150), item("Service charge 10%", 30, null, null), item("CGST 2.5%", 8, null, null), item("SGST 2.5%", 12, null, null), item("Cake", 300)]);
    const kinds = checkBill(b, [b]).findings.map((f) => f.kind);
    expect(kinds).toEqual(expect.arrayContaining(["duplicate", "service_charge", "tax", "tax_mismatch"]));
  });
  it("flags an item that costs more than usual, against earlier bills only", () => {
    const r = checkBill(ratna, all);
    const price = r.findings.find((f) => f.kind === "price");
    expect(price?.text).toBe("Tomato: ₹58/kg here, you usually pay ₹34/kg at Rythu Bazaar. That's ₹48 more on this line.");
    // The earliest bill has no history, so nothing to compare.
    expect(checkBill(rythu1, all).findings.some((f) => f.kind === "price")).toBe(false);
  });
  it("handles a total-only bill", () => {
    expect(checkBill(auto, all).findings).toEqual([{ kind: "adds_up", warn: false, text: "This bill has only a total (₹80), no items to check." }]);
  });
  it("knows charge words, tax and nothing", () => {
    expect(chargeKind("Packing charges")).toBe("Packaging");
    expect(chargeKind("IGST 18%")).toBe("Tax");
    expect(chargeKind("Round off")).toBe("Round-off");
    expect(chargeKind("Tomato")).toBeNull();
  });
});

describe("pickBill", () => {
  it("picks by id, by shop's latest, or the latest bill with items", () => {
    expect(pickBill(all, { bill_id: swiggy1.id })?.id).toBe(swiggy1.id);
    expect(pickBill(all, { shop: "swiggy" })?.id).toBe(swiggy2.id);
    expect(pickBill(all, {})?.id).toBe(swiggy2.id);
    expect(pickBill(all, { bill_id: "nope" })).toBeNull();
    expect(pickBill([], {})).toBeNull();
  });
});

describe("pages the assistant may open", () => {
  it("builds links only to app screens", () => {
    expect(pageHref("spending", { search: "Swiggy & co" })).toBe("/spending?q=Swiggy%20%26%20co");
    expect(pageHref("bill", { billId: swiggy1.id })).toBe(`/bills/${swiggy1.id}`);
    expect(pageHref("bill", { billId: "../../admin" })).toBeNull();
    expect(pageHref("home")).toBe("/");
  });
  it("refuses anything else in the browser", () => {
    for (const ok of ["/", "/spending", "/spending?q=Swiggy%20%26%20co", "/analysis", "/knows", "/add", "/check", `/bills/${swiggy1.id}`]) expect(safeAppHref(ok)).toBe(ok);
    for (const bad of ["https://evil.example", "//evil.example", "javascript:alert(1)", "/spending?q=a&next=//evil", "/bills/1", "/login", null, 42]) expect(safeAppHref(bad)).toBeNull();
  });
});

describe("soundPrefix: replies keep only backed-up numbers", () => {
  const allowed = new Set([1236, 4]);
  const ok = (t: string) => numbersIn(t).every((x) => allowed.has(x));
  it("keeps a reply whose numbers are all allowed", () => {
    expect(soundPrefix("You spent **₹1,236** across 4 orders.", ok)).toBe("You spent **₹1,236** across 4 orders.");
  });
  it("drops a trailing line or sentence with a made-up number", () => {
    expect(soundPrefix("You spent ₹1,236.\n- That's about ₹41 a day.", ok)).toBe("You spent ₹1,236.");
    expect(soundPrefix("You spent ₹1,236. That's ₹41 a day.", ok)).toBe("You spent ₹1,236.");
  });
  it("gives up when the first sentence is made up", () => {
    expect(soundPrefix("You spent ₹999.", ok)).toBeNull();
  });
});
