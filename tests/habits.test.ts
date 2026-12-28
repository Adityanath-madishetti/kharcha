import { describe, expect, it } from "vitest";
import { habitFor, habitLine, ordinal, type HabitBill } from "@/lib/habits";

const TODAY = "2026-12-28";
const day = (offset: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - offset * 86_400_000).toISOString().slice(0, 10);
const swiggy = (offset: number): HabitBill => ({ merchant: "Swiggy", merchant_en: "Swiggy", category: "dining", date: day(offset), total: 300 });
const kirana = (offset: number): HabitBill => ({ merchant: "వెంకటేశ్వర కిరాణా", merchant_en: "Venkateswara Kirana", category: "groceries", date: day(offset), total: 500 });
// Eight weeks of one Swiggy order a week, plus groceries for history.
const history = [...Array.from({ length: 8 }, (_, w) => swiggy(10 + w * 7)), ...Array.from({ length: 9 }, (_, w) => kirana(3 + w * 7))];

describe("habitFor", () => {
  it("notices a shop ordered from more often than usual", () => {
    const bills = [...history, swiggy(1), swiggy(3)];
    const h = habitFor("Can I order Swiggy biryani for ₹320?", "dining", bills, TODAY)!;
    expect(h).toMatchObject({ label: "Swiggy", by: "shop", nth: 3, perWeek: 1, usual: 1, weeks: 7 });
    expect(habitLine(h)).toBe("This would be your 3rd Swiggy purchase in 7 days. You usually have about 1 a week.");
  });

  it("stays quiet at the usual pace", () => {
    expect(habitFor("swiggy biryani 320", "dining", [...history, swiggy(2)], TODAY)).toBeNull(); // 2nd vs 1 a week
    expect(habitFor("swiggy biryani 320", "dining", history, TODAY)).toBeNull(); // 1st this week
  });

  it("falls back to the category when no shop is named", () => {
    const bills = [...history, swiggy(0), swiggy(2)];
    const h = habitFor("can I eat out tonight for 600", "dining", bills, TODAY)!;
    expect(h).toMatchObject({ by: "category", label: "Dining & delivery", nth: 3 });
    expect(habitLine(h)).toContain("dining & delivery purchase");
  });

  it("says 'less than one a week' for something rare", () => {
    const rare = [...history.filter((b) => b.category !== "dining"), swiggy(40), swiggy(1)];
    const h = habitFor("swiggy 300", "dining", rare, TODAY)!;
    expect(h.usual).toBeNull();
    expect(habitLine(h)).toContain("less than one a week");
  });

  it("needs three weeks of history", () => {
    expect(habitFor("swiggy 300", "dining", [swiggy(0), swiggy(1), swiggy(2), swiggy(15)], TODAY)).toBeNull();
  });

  it("matches the shop by its own-script name too, and ignores short or partial names", () => {
    const bills = [...history, kirana(0), kirana(1)];
    expect(habitFor("వెంకటేశ్వర కిరాణా లో 400", null, bills, TODAY)?.label).toBe("Venkateswara Kirana");
    const ab = [...history, { ...swiggy(0), merchant: "Ab", merchant_en: "Ab" }];
    expect(habitFor("absolutely need a phone", "shopping", ab, TODAY)).toBeNull();
  });

  it("returns null with no shop and no usable category, or no bills", () => {
    expect(habitFor("a phone for 20000", null, history, TODAY)).toBeNull();
    expect(habitFor("a phone for 20000", "other", history, TODAY)).toBeNull();
    expect(habitFor("swiggy", "dining", [], TODAY)).toBeNull();
  });

  it("ignores bills dated in the future", () => {
    const bills = [...history, swiggy(-1), swiggy(-2), swiggy(-3)];
    expect(habitFor("swiggy 300", "dining", bills, TODAY)).toBeNull();
  });

  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]);
  });
});

describe("habitFor, more", () => {
  it("matches a shop named in another script through the English hint", () => {
    const bills = [...history, swiggy(1), swiggy(3)];
    expect(habitFor("ఈ రోజు స్విగ్గీలో ₹289కి బిర్యానీ ఆర్డర్ చేయొచ్చా?", "dining", bills, TODAY, "Swiggy")?.label).toBe("Swiggy");
  });
  it("stays quiet for a busy category at its normal level (8th vs 6 a week)", () => {
    const chai = (o: number): HabitBill => ({ merchant: "Tea stall", merchant_en: "Tea stall", category: "dining", date: day(o), total: 20 });
    const bills = [...history, ...Array.from({ length: 56 }, (_, i) => chai(7 + i)).filter((_, i) => i % 7 < 6), ...Array.from({ length: 7 }, (_, i) => chai(i))];
    expect(habitFor("chai 20", "dining", bills, TODAY)).toBeNull();
  });
});
