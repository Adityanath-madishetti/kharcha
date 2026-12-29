import { describe, expect, it } from "vitest";
import { awayOn, checkBill, cleanArrangement, dayRuns, daysIn, lastMonth, qtyText, weekdayOf, type Arrangement, type MonthlyCard } from "@/lib/vendor";

// November 2026 starts on a Sunday: Sundays are 1, 8, 15, 22, 29.
const ARR: Arrangement = { item: "Milk", unit: "litre", daily: 1, weekdays: { sun: 1.5 }, rate: 62, away: [{ from: 10, to: 14 }] };
const grid = (f: (d: number) => number, n = 30) => Array.from({ length: n }, (_, i) => ({ day: i + 1, quantity: f(i + 1) })).filter((d) => d.quantity > 0);
const sunday = (d: number) => (d - 1) % 7 === 0;

// What Doc AI read live from the November test card (every day marked).
const NOV: MonthlyCard = {
  vendor: "Sri Lakshmi Milk Dairy", item: "Buffalo milk", unit: "litre", month: "2026-11", rate: 62,
  quantity_total: 32.5, amount_total: 2015, previous_balance: 0, days: grid((d) => (sunday(d) ? 1.5 : 1)),
};

describe("calendar helpers", () => {
  it("knows month lengths and weekdays", () => {
    expect(daysIn("2026-11")).toBe(30);
    expect(daysIn("2028-02")).toBe(29);
    expect(weekdayOf("2026-11", 1)).toBe("sun");
    expect(weekdayOf("2026-12", 25)).toBe("fri");
    expect(lastMonth("2026-12-28")).toBe("2026-11");
    expect(lastMonth("2027-01-03")).toBe("2026-12");
  });
  it("writes quantities the way a milk card does", () => {
    expect([1.5, 0.5, 2, 2.25, 0.75, 1.2].map(qtyText)).toEqual(["1½", "½", "2", "2¼", "¾", "1.2"]);
  });
  it("collapses runs of days", () => {
    expect(dayRuns([14, 10, 11, 12, 13])).toBe("10–14");
    expect(dayRuns([3, 7, 8, 20])).toBe("3, 7–8, 20");
    expect(dayRuns([])).toBe("");
  });
});

describe("checkBill", () => {
  it("catches milk billed on the days the family was away", () => {
    const c = checkBill(ARR, NOV, "2026-11");
    // 25 days at home: 20 weekdays × 1 + 5 Sundays × 1½ = 27½ L × ₹62 = ₹1,705
    expect(c.awayDays).toBe(5);
    expect(c.groups).toEqual([{ qty: 1, days: 20 }, { qty: 1.5, days: 5 }]);
    expect(c.expectedQty).toBe(27.5);
    expect(c.expectedAmount).toBe(1705);
    expect(c.cardSum).toBe(32.5);
    expect(c.billedAmount).toBe(2015);
    expect(c.difference).toBe(310);
    expect(c.verdict).toBe("over");
    expect(c.diffs.map((d) => d.day)).toEqual([10, 11, 12, 13, 14]);
    expect(c.diffs.every((d) => d.away && d.card === 1 && d.expected === 0)).toBe(true);
    expect(c.boxesVsTotal).toBeNull();
    expect(c.qtyTimesRate).toBeNull();
    expect(c.previousBalance).toBeNull();
  });

  it("says it matches when the card follows the arrangement", () => {
    const card = { ...NOV, quantity_total: 27.5, amount_total: 1705, days: grid((d) => (d >= 10 && d <= 14 ? 0 : sunday(d) ? 1.5 : 1)) };
    const c = checkBill(ARR, card, "2026-11");
    expect(c.verdict).toBe("match");
    expect(c.diffs).toEqual([]);
    expect(c.difference).toBe(0);
  });

  it("catches a card whose boxes don't add up to its own total (the October test card)", () => {
    // Away 10–14 crossed out, 21 blank, 2 L on the 17th: boxes add to 26, card says 31.
    const oct: MonthlyCard = {
      month: "2026-10", rate: 62, quantity_total: 31, amount_total: 1922, previous_balance: 124,
      days: grid((d) => (d >= 10 && d <= 14 ? 0 : d === 21 ? 0 : d === 17 ? 2 : 1), 31),
    };
    const c = checkBill({ ...ARR, weekdays: {} }, oct, "2026-10");
    expect(c.cardSum).toBe(26);
    expect(c.boxesVsTotal).toEqual({ boxes: 26, written: 31 });
    expect(c.qtyTimesRate).toBeNull(); // 31 × 62 = 1,922 is right; the 31 is what's wrong
    expect(c.expectedQty).toBe(26); // 31 days − 5 away
    expect(c.difference).toBe(1922 - 26 * 62);
    expect(c.previousBalance).toBe(124);
    expect(c.diffs).toEqual([
      { day: 17, card: 2, expected: 1, away: false },
      { day: 21, card: 0, expected: 1, away: false },
    ]);
  });

  it("catches a wrong multiplication and a changed rate", () => {
    const card = { ...NOV, rate: 64, quantity_total: 32.5, amount_total: 2100 };
    const c = checkBill(ARR, card, "2026-11");
    expect(c.qtyTimesRate).toEqual({ product: 2080, written: 2100 });
    expect(c.rateDiff).toEqual({ agreed: 62, card: 64 });
    expect(c.rate).toBe(62); // expected uses the agreed rate
  });

  it("works from a total-only bill, with no grid to compare", () => {
    const c = checkBill(ARR, { quantity_total: 30, rate: 62 }, "2026-11");
    expect(c.hasGrid).toBe(false);
    expect(c.diffs).toEqual([]);
    expect(c.billedAmount).toBe(1860); // 30 × 62, worked out here
    expect(c.difference).toBe(1860 - 1705);
  });

  it("falls back to the card's rate, and says unknown with no rate at all", () => {
    expect(checkBill({ ...ARR, rate: null }, NOV, "2026-11").expectedAmount).toBe(1705);
    const c = checkBill({ ...ARR, rate: null }, { days: NOV.days }, "2026-11");
    expect(c.expectedAmount).toBeNull();
    expect(c.billedAmount).toBeNull();
    expect(c.verdict).toBe("unknown");
  });

  it("says under when the vendor billed less", () => {
    expect(checkBill(ARR, { ...NOV, amount_total: 1600 }, "2026-11").verdict).toBe("under");
  });

  it("ignores junk days from the reader", () => {
    const card = { ...NOV, days: [...NOV.days!, { day: 31, quantity: 1 }, { day: 0, quantity: 1 }, { day: 5.5, quantity: 1 }, { day: 6, quantity: 900 }] };
    expect(checkBill(ARR, card, "2026-11").cardSum).toBe(32.5);
  });

  it("handles only-some-days arrangements (no paper on Sundays)", () => {
    const paper: Arrangement = { item: "Newspaper", unit: "paper", daily: 1, weekdays: { sun: 0 }, rate: 8, away: [] };
    const c = checkBill(paper, { amount_total: 200 }, "2026-11");
    expect(c.expectedQty).toBe(25);
    expect(c.groups).toEqual([{ qty: 1, days: 25 }]);
    expect(c.expectedAmount).toBe(200);
    expect(c.verdict).toBe("match");
  });
});

describe("cleanArrangement", () => {
  const text = "1 litre milk every day, 1½ on Sundays, ₹62 a litre, we were away 10 to 14";
  it("keeps what the words support", () => {
    const a = cleanArrangement({ item: "Milk", unit: "litre", daily: 1, weekdays: { sunday: 1.5 }, rate: 62, away: [{ from: 10, to: 14 }] }, text)!;
    expect(a).toEqual(ARR);
  });
  it("drops a rate and away days that weren't said", () => {
    const a = cleanArrangement({ daily: 1, rate: 65, away: [{ from: 3, to: 4 }] }, text)!;
    expect(a.rate).toBeNull();
    expect(a.away).toEqual([]);
    expect(a.item).toBe("Milk");
  });
  it("rejects bad ranges and odd quantities", () => {
    const a = cleanArrangement({ daily: 900, weekdays: { funday: 2, sat: -1, mon: 1 }, away: [{ from: 14, to: 10 }, { from: 10 }] }, text)!;
    expect(a.daily).toBe(1);
    expect(a.weekdays).toEqual({}); // mon equals daily, so not an exception
    expect(a.away).toEqual([{ from: 10, to: 10 }]);
  });
  it("returns null with nothing to clean", () => {
    expect(cleanArrangement(null, text)).toBeNull();
  });
});

// The /check date grid marks the days away (it used to show them like any other).
describe("awayOn", () => {
  it("covers every date in each range, ends included", () => {
    const away = [{ from: 10, to: 14 }, { from: 28, to: 28 }];
    expect([9, 10, 12, 14, 15, 27, 28, 29].map((d) => awayOn(away, d))).toEqual([false, true, true, true, false, false, true, false]);
    expect(awayOn([], 10)).toBe(false);
  });
});
