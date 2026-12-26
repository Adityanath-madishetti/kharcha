import { describe, expect, it } from "vitest";
import { leftToSpend, parseRupees } from "@/lib/budget";

describe("leftToSpend", () => {
  it("is budget minus spent, with a per-day allowance", () => {
    expect(leftToSpend({ budget: 30000, spent: 1848, daysLeft: 6 })).toEqual({ left: 28152, perDay: 4692 });
  });
  it("goes negative when over budget, with no per-day figure", () => {
    expect(leftToSpend({ budget: 1000, spent: 1250.5, daysLeft: 3 })).toEqual({ left: -250.5, perDay: null });
  });
  it("has no per-day figure when exactly nothing is left", () => {
    expect(leftToSpend({ budget: 500, spent: 500, daysLeft: 10 }).perDay).toBeNull();
  });
  it("rounds away float noise", () => {
    expect(leftToSpend({ budget: 0.3, spent: 0.1, daysLeft: 1 }).left).toBe(0.2);
  });
  it("returns nulls with no budget set", () => {
    expect(leftToSpend({ budget: null, spent: 100, daysLeft: 5 })).toEqual({ left: null, perDay: null });
  });
});

describe("parseRupees", () => {
  it.each([
    ["30000", 30000],
    ["30,000", 30000],
    ["₹ 30,000", 30000],
    ["1999.50", 1999.5],
  ])("reads %s", (input, want) => expect(parseRupees(input)).toBe(want));
  it.each(["", "abc", "-500", "1e9", "12.345", "30 000 rupees", "0x1F"])("rejects %j", (input) =>
    expect(parseRupees(input)).toBeNull(),
  );
});
