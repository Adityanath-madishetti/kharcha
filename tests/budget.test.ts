import { describe, expect, it } from "vitest";
import { capAlert, leftToSpend, parseRupees } from "@/lib/budget";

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
  it("subtracts payments still to come and goal set-aside (the plan's worked example)", () => {
    expect(leftToSpend({ budget: 30000, spent: 12000, committed: 8000, setAside: 2000, daysLeft: 8 })).toEqual({ left: 8000, perDay: 1000 });
  });
  it("can go below zero because of commitments alone", () => {
    expect(leftToSpend({ budget: 10000, spent: 4000, committed: 8000, daysLeft: 5 })).toEqual({ left: -2000, perDay: null });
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

describe("capAlert", () => {
  const caps = [{ label: "Eating out", category: "dining", amount: 3000 }, { label: "Groceries", category: "groceries", amount: 4000 }];
  it("a cap nearly used up (demo: ₹2,852 of ₹3,000)", () => {
    expect(capAlert(caps, new Map([["dining", 2852], ["groceries", 1900]]))).toEqual({ label: "Eating out", limit: 3000, spent: 2852, over: false });
  });
  it("a cap passed outranks one nearly used", () => {
    expect(capAlert(caps, new Map([["dining", 2900], ["groceries", 4100]]))?.label).toBe("Groceries");
  });
  it("quiet while every cap has room", () => {
    expect(capAlert(caps, new Map([["dining", 1000]]))).toBeNull();
    expect(capAlert([], new Map())).toBeNull();
  });
});
