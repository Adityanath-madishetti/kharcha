import { describe, expect, it } from "vitest";
import { latestOvercharge, median, parseQuantity, priceFlag, type DatedLine, type Purchase } from "@/lib/pricing";

describe("parseQuantity", () => {
  it.each([
    ["2kg", 2, "kg"],
    ["2 kg", 2, "kg"],
    ["2 Kgs", 2, "kg"],
    ["1/2 kg", 0.5, "kg"],
    ["½ kg", 0.5, "kg"],
    ["1½kg", 1.5, "kg"],
    ["500g", 0.5, "kg"],
    ["250 gm", 0.25, "kg"],
    ["1 dozen", 12, "pc"],
    ["2 L", 2, "l"],
    ["500ml", 0.5, "l"],
    ["3 pcs", 3, "pc"],
    ["2 packets", 2, "pkt"],
    ["2", 2, "n"],
    ["1.5", 1.5, "n"],
    ["1 కిలో", 1, "kg"],
    ["2 किलो", 2, "kg"],
    ["1kg.", 1, "kg"],
  ])("%s → %d %s", (input, value, unit) => {
    const q = parseQuantity(input);
    expect(q?.unit).toBe(unit);
    expect(q?.value).toBeCloseTo(value);
  });

  it.each([null, "", "  ", "a bunch", "1 bunch", "0 kg", "0", "kg", "2 x 500g", "1/0 kg", "abc 2"])("%s → null", (input) => {
    expect(parseQuantity(input)).toBeNull();
  });
});

describe("median", () => {
  it("odd, even, unsorted", () => {
    expect(median([30, 28, 26])).toBe(28);
    expect(median([40, 20, 30, 10])).toBe(25);
    expect(median([])).toBeNaN();
  });
});

const buy = (amount: number | null, quantity: string | null, shop: string | null): Purchase => ({ amount, quantity, shop });

describe("priceFlag", () => {
  const rythu = [buy(28, "1kg", "Rythu Bazaar"), buy(56, "2kg", "Rythu Bazaar"), buy(30, "1 kg", "Rythu Bazaar")];

  it("flags a clearly higher price per kg and names where you usually buy it", () => {
    const f = priceFlag(buy(40, "1kg", "Ravi Stores"), rythu);
    expect(f).toMatchObject({ paid: 40, usual: 28, per: "/kg", extra: 12, count: 3, usualShop: "Rythu Bazaar", here: false });
  });

  it("compares per unit, so a bigger bag at a fair price is not flagged", () => {
    expect(priceFlag(buy(60, "2kg", "Ravi Stores"), rythu)).toBeNull();
  });

  it("converts grams to kg", () => {
    const f = priceFlag(buy(20, "500g", "Ravi Stores"), rythu);
    expect(f).toMatchObject({ paid: 40, usual: 28, extra: 6 });
  });

  it("never flags a first or second-ever purchase", () => {
    expect(priceFlag(buy(100, "1kg", "X"), [])).toBeNull();
    expect(priceFlag(buy(100, "1kg", "X"), [buy(28, "1kg", "Y")])).toBeNull();
  });

  it("stays quiet under 15% more", () => {
    expect(priceFlag(buy(32, "1kg", "Ravi Stores"), rythu)).toBeNull(); // 14% over ₹28
  });

  it("stays quiet when the line costs under ₹5 more, even at a high ratio", () => {
    const cheap = [buy(10, "1 pc", "A"), buy(10, "1 pc", "A")];
    expect(priceFlag(buy(14, "1 pc", "B"), cheap)).toBeNull(); // 40% more but only ₹4
  });

  it("does not compare different units", () => {
    const litres = [buy(60, "1 L", "A"), buy(60, "1 L", "A")];
    expect(priceFlag(buy(200, "1kg", "A"), litres)).toBeNull();
  });

  it("compares lines with no quantity only at the same shop", () => {
    const hist = [buy(50, null, "Naga aunty"), buy(50, null, "Naga aunty")];
    expect(priceFlag(buy(80, null, "Ravi Stores"), hist)).toBeNull();
    expect(priceFlag(buy(80, null, "Naga aunty"), hist)).toMatchObject({ paid: 80, usual: 50, per: "", here: true, usualShop: null });
  });

  it("compares unparsed quantities only when written the same", () => {
    const hist = [buy(20, "1 bunch", "A"), buy(20, "1 Bunch", "B")];
    expect(priceFlag(buy(30, "1 bunch", "C"), hist)).toMatchObject({ usual: 20, extra: 10 });
    expect(priceFlag(buy(30, "2 bunches", "C"), hist)).toBeNull();
  });

  it("says 'here' when your usual shop is this shop", () => {
    const f = priceFlag(buy(40, "1kg", "rythu  bazaar"), rythu);
    expect(f).toMatchObject({ here: true, usualShop: null, usual: 28 });
  });

  it("at your usual shop, compares only with that shop's prices (regression)", () => {
    const hist = [buy(28, "1kg", "Rythu Bazaar"), buy(30, "1kg", "Rythu Bazaar"), buy(60, "1kg", "Ravi"), buy(60, "1kg", "Ravi")];
    // Rythu has half the purchases: its median is 29, not the overall 45.
    expect(priceFlag(buy(40, "1kg", "Rythu Bazaar"), hist)).toMatchObject({ usual: 29, here: true, count: 2 });
    expect(priceFlag(buy(40, "1kg", "Rythu Bazaar"), [...hist.slice(0, 2), buy(40, "1kg", "Ravi")])).toMatchObject({ usual: 29, here: true });
  });

  it("uses all shops when no single shop has half the purchases", () => {
    const mixed = [buy(28, "1kg", "A"), buy(30, "1kg", "B"), buy(26, "1kg", "C")];
    expect(priceFlag(buy(40, "1kg", "D"), mixed)).toMatchObject({ usual: 28, usualShop: null, here: false });
  });

  it("ignores lines with no or zero amount", () => {
    expect(priceFlag(buy(null, "1kg", "A"), rythu)).toBeNull();
    expect(priceFlag(buy(0, "1kg", "A"), rythu)).toBeNull();
    expect(priceFlag(buy(40, "1kg", "A"), [buy(null, "1kg", "B"), buy(28, "1kg", "B")])).toBeNull();
  });
});

describe("latestOvercharge", () => {
  let seq = 0;
  const line = (key: string, amount: number, date: string, shop: string, receiptId = `r${seq++}`): DatedLine => ({
    key,
    name: key,
    amount,
    quantity: "1kg",
    shop,
    receiptId,
    date,
    createdAt: `${date}T10:00:00Z`,
  });

  it("finds the newest bill's biggest overcharge within the window", () => {
    const lines = [
      line("tomato", 28, "2026-12-01", "Rythu"),
      line("tomato", 30, "2026-12-05", "Rythu"),
      line("onion", 30, "2026-12-01", "Rythu"),
      line("onion", 30, "2026-12-05", "Rythu"),
      line("tomato", 40, "2026-12-20", "Ravi", "new"),
      line("onion", 50, "2026-12-20", "Ravi", "new"),
    ];
    expect(latestOvercharge(lines, "2026-12-26")).toMatchObject({ name: "onion", shop: "Ravi", paid: 50, usual: 30, extra: 20 });
  });

  it("only compares against earlier purchases, never against later ones", () => {
    const lines = [line("tomato", 40, "2026-12-20", "Ravi"), line("tomato", 28, "2026-12-21", "R"), line("tomato", 28, "2026-12-22", "R")];
    expect(latestOvercharge(lines, "2026-12-26")).toBeNull();
  });

  it("ignores bills older than the window and lines with no key", () => {
    const lines = [
      line("tomato", 28, "2026-11-01", "R"),
      line("tomato", 28, "2026-11-02", "R"),
      line("tomato", 40, "2026-11-10", "Ravi"),
      { ...line("x", 99, "2026-12-25", "Ravi"), key: null },
    ];
    expect(latestOvercharge(lines, "2026-12-26")).toBeNull();
  });

  it("returns null with no history", () => {
    expect(latestOvercharge([], "2026-12-26")).toBeNull();
  });
});
