import { describe, expect, it } from "vitest";
import {
  cardProblem,
  cleanCard,
  commitmentStatus,
  goalPlan,
  isIsoDate,
  previewPerMonth,
  summarize,
  type Card,
  type KnowledgeRow,
} from "@/lib/knowledge";

// created_at is a timestamptz; noon IST keeps the India-time date obvious.
const at = (d: string) => `${d}T06:30:00Z`;
const row = (o: Partial<KnowledgeRow>): KnowledgeRow => ({
  id: "k1",
  kind: "commitment",
  label: "Rent",
  raw_text: "rent 8000 on 5th",
  amount: 8000,
  due_day: 5,
  target_date: null,
  category: "rent",
  paid_month: null,
  created_at: at("2026-11-20"),
  ...o,
});

describe("cleanCard", () => {
  it("keeps a well-formed monthly payment", () => {
    expect(cleanCard({ kind: "commitment", label: " Rent ", amount: 8000, due_day: 5, date: null, category: "rent", unsure: null })).toEqual({
      kind: "commitment", label: "Rent", amount: 8000, due_day: 5, date: null, category: "rent", unsure: null,
    });
  });
  it("rejects unknown kinds and non-objects", () => {
    expect(cleanCard({ kind: "loan", label: "x" })).toBeNull();
    expect(cleanCard("rent")).toBeNull();
    expect(cleanCard(null)).toBeNull();
  });
  it.each([[-5], [0], [Number.NaN], [Infinity], [2e9], ["abc"], [true]])("drops a bad amount %j", (amount) => {
    expect(cleanCard({ kind: "goal", amount })?.amount).toBeNull();
  });
  it("reads amounts sent as strings, and rounds paise", () => {
    expect(cleanCard({ kind: "goal", amount: "₹20,000" })?.amount).toBe(20000);
    expect(cleanCard({ kind: "goal", amount: 99.999 })?.amount).toBe(100);
  });
  it.each([[0], [32], [5.5], ["x"]])("drops a bad due day %j", (due_day) => {
    expect(cleanCard({ kind: "commitment", amount: 1, due_day })?.due_day).toBeNull();
  });
  it.each(["2026-02-30", "2026-13-01", "next month", "2026-1-5"])("drops a bad date %j", (date) => {
    expect(cleanCard({ kind: "goal", amount: 1, date })?.date).toBeNull();
  });
  it("drops a category outside the list", () => {
    expect(cleanCard({ kind: "target", amount: 5000, category: "alcohol" })?.category).toBeNull();
  });
  it("blanks fields that don't belong to the kind", () => {
    expect(cleanCard({ kind: "context", label: "Wedding this month", amount: 15000, due_day: 3, date: "2027-01-10", category: "other" })).toMatchObject({
      amount: null, due_day: null, date: null, category: null,
    });
    expect(cleanCard({ kind: "goal", amount: 1, due_day: 5, category: "rent" })).toMatchObject({ due_day: null, category: null });
    expect(cleanCard({ kind: "target", amount: 1, due_day: 5, date: "2027-01-10", category: "dining" })).toMatchObject({ due_day: null, date: null });
  });
  it("treats a payment with a date as one-off", () => {
    expect(cleanCard({ kind: "commitment", amount: 5000, due_day: 10, date: "2027-01-10" })).toMatchObject({ due_day: null, date: "2027-01-10" });
  });
  it("caps long labels and fills a missing one", () => {
    expect(cleanCard({ kind: "goal", label: "x".repeat(200) })?.label).toHaveLength(60);
    expect(cleanCard({ kind: "goal" })?.label).toBe("Savings goal");
  });
});

describe("cardProblem", () => {
  const base: Card = { kind: "commitment", label: "Rent", amount: 8000, due_day: 5, date: null, category: "rent", unsure: null };
  const today = "2026-12-26";
  it("passes complete cards", () => {
    expect(cardProblem(base, today)).toBeNull();
    expect(cardProblem({ ...base, kind: "context", amount: null, label: "Salary on the 1st" }, today)).toBeNull();
    expect(cardProblem({ ...base, kind: "goal", due_day: null, date: null }, today)).toBeNull(); // a goal may have no date
  });
  it("needs an amount for payments, goals and caps", () => {
    for (const kind of ["commitment", "goal", "target"] as const) expect(cardProblem({ ...base, kind, amount: null }, today)).toMatch(/Add/);
  });
  it("needs a category for a cap", () => {
    expect(cardProblem({ ...base, kind: "target", category: null }, today)).toMatch(/category/);
  });
  it("refuses dates that have gone", () => {
    expect(cardProblem({ ...base, due_day: null, date: "2026-11-30" }, today)).toMatch(/passed/);
    expect(cardProblem({ ...base, due_day: null, date: "2026-12-02" }, today)).toBeNull(); // earlier this month: still due
    expect(cardProblem({ ...base, kind: "goal", date: "2026-12-25" }, today)).toMatch(/passed/);
  });
});

describe("commitmentStatus — monthly", () => {
  it("counts until marked paid, and is overdue after its day", () => {
    expect(commitmentStatus(row({}), "2026-12-03")).toMatchObject({ counts: true, paid: false, dueDate: "2026-12-05", overdue: false });
    expect(commitmentStatus(row({}), "2026-12-06")).toMatchObject({ counts: true, overdue: true });
  });
  it("stops counting once paid this month, and shows next month's date", () => {
    expect(commitmentStatus(row({ paid_month: "2026-12-01" }), "2026-12-06")).toMatchObject({ counts: false, paid: true, overdue: false, nextDate: "2027-01-05" });
  });
  it("counts again the month after it was paid", () => {
    expect(commitmentStatus(row({ paid_month: "2026-11-01" }), "2027-01-02")).toMatchObject({ counts: true, paid: false });
  });
  it("added after this month's due day: starts next month", () => {
    const r = row({ created_at: at("2026-12-26") });
    expect(commitmentStatus(r, "2026-12-26")).toMatchObject({ counts: false, nextDate: "2027-01-05" });
    expect(commitmentStatus(r, "2027-01-02")).toMatchObject({ counts: true, dueDate: "2027-01-05" });
  });
  it("added on or before the due day: counts this month", () => {
    expect(commitmentStatus(row({ created_at: at("2026-12-05") }), "2026-12-05")).toMatchObject({ counts: true });
    expect(commitmentStatus(row({ created_at: at("2026-12-01"), due_day: 28 }), "2026-12-26")).toMatchObject({ counts: true, dueDate: "2026-12-28" });
  });
  it("with no day: counts this month, even when just added", () => {
    expect(commitmentStatus(row({ due_day: null, created_at: at("2026-12-26") }), "2026-12-26")).toMatchObject({ counts: true, dueDate: null, overdue: false });
  });
  it("clamps day 31 to short months", () => {
    expect(commitmentStatus(row({ due_day: 31 }), "2027-02-10")?.dueDate).toBe("2027-02-28");
    expect(commitmentStatus(row({ due_day: 31 }), "2028-02-10")?.dueDate).toBe("2028-02-29");
  });
  it("uses India time for the day it was added", () => {
    // 20:00 UTC on Dec 4 is 01:30 on Dec 5 in India: added on the due day, so it counts.
    expect(commitmentStatus(row({ created_at: "2026-12-04T20:00:00Z" }), "2026-12-05")?.counts).toBe(true);
  });
  it("ignores other kinds and missing amounts", () => {
    expect(commitmentStatus(row({ kind: "goal" }), "2026-12-05")).toBeNull();
    expect(commitmentStatus(row({ amount: null }), "2026-12-05")).toBeNull();
  });
});

describe("commitmentStatus — one-off", () => {
  const once = row({ label: "Wedding gift", amount: 5000, due_day: null, target_date: "2027-01-10", category: "other" });
  it("counts only in its own month", () => {
    expect(commitmentStatus(once, "2026-12-26")).toMatchObject({ counts: false, nextDate: "2027-01-10", dueDate: null });
    expect(commitmentStatus(once, "2027-01-03")).toMatchObject({ counts: true, dueDate: "2027-01-10", overdue: false });
    expect(commitmentStatus(once, "2027-01-11")).toMatchObject({ counts: true, overdue: true });
    expect(commitmentStatus(once, "2027-02-01")).toMatchObject({ counts: false, nextDate: null });
  });
  it("stops counting once paid", () => {
    expect(commitmentStatus({ ...once, paid_month: "2027-01-01" }, "2027-01-11")).toMatchObject({ counts: false, paid: true, overdue: false });
  });
});

describe("goalPlan", () => {
  const goal = row({ kind: "goal", label: "Goa trip", amount: 20000, due_day: null, target_date: "2027-03-31", category: null, created_at: at("2026-12-26") });
  it("spreads the amount over the months from adding to the goal month", () => {
    expect(goalPlan(goal, "2026-12-26")).toMatchObject({ months: 4, perMonth: 5000, counts: true });
  });
  it("keeps the same monthly figure in later months", () => {
    expect(goalPlan(goal, "2027-02-10")).toMatchObject({ perMonth: 5000, counts: true });
    expect(goalPlan(goal, "2027-03-31")).toMatchObject({ counts: true });
  });
  it("stops after the goal month", () => {
    expect(goalPlan(goal, "2027-04-01")?.counts).toBe(false);
  });
  it("rounds up, so the goal is met", () => {
    expect(goalPlan({ ...goal, amount: 10000, target_date: "2027-02-15" }, "2026-12-26")?.perMonth).toBe(3334);
  });
  it("a goal this month takes the whole amount", () => {
    expect(goalPlan({ ...goal, target_date: "2026-12-31" }, "2026-12-26")).toMatchObject({ months: 1, perMonth: 20000 });
  });
  it("without a date: shown, but nothing set aside", () => {
    expect(goalPlan({ ...goal, target_date: null }, "2026-12-26")).toMatchObject({ perMonth: null, counts: false });
  });
});

describe("previewPerMonth", () => {
  it("matches what the saved goal will show", () => {
    expect(previewPerMonth(20000, "2027-03-31", "2026-12-26")).toEqual({ months: 4, perMonth: 5000 });
  });
  it("is null without an amount or date, or with a past date", () => {
    expect(previewPerMonth(null, "2027-03-31", "2026-12-26")).toBeNull();
    expect(previewPerMonth(20000, null, "2026-12-26")).toBeNull();
    expect(previewPerMonth(20000, "2026-12-01", "2026-12-26")).toBeNull();
  });
});

describe("summarize", () => {
  it("adds up what is still to pay and set aside, and sorts what's due first", () => {
    const rows = [
      row({ id: "a", label: "Netflix", amount: 649, due_day: 28, created_at: at("2026-12-01") }),
      row({ id: "b", label: "Rent", amount: 8000, due_day: 5, created_at: at("2026-11-01") }),
      row({ id: "c", label: "Maid", amount: 3000, due_day: 1, paid_month: "2026-12-01" }),
      row({ id: "d", kind: "goal", label: "Trip", amount: 20000, due_day: null, target_date: "2027-03-31", created_at: at("2026-12-26") }),
      row({ id: "e", kind: "context", label: "Wedding", amount: null, due_day: null }),
      row({ id: "f", kind: "target", label: "Dining", amount: 2000, due_day: null, category: "dining" }),
    ];
    const s = summarize(rows, "2026-12-26");
    expect(s.committed).toBe(8649);
    expect(s.setAside).toBe(5000);
    expect(s.commitments.map((c) => c.id)).toEqual(["b", "a", "c"]);
    expect(s.goals.map((g) => g.id)).toEqual(["d"]);
  });
  it("is all zeros with nothing known", () => {
    expect(summarize([], "2026-12-26")).toEqual({ commitments: [], goals: [], committed: 0, setAside: 0 });
  });
});

describe("isIsoDate", () => {
  it("accepts real dates only", () => {
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2027-02-29")).toBe(false);
    expect(isIsoDate(20270101)).toBe(false);
  });
});

import { jsonObject, rollForward } from "@/lib/knowledge";

describe("jsonObject", () => {
  it("reads a bare object, or one wrapped in fences or chatter", () => {
    expect(jsonObject('{"cards":[]}')).toEqual({ cards: [] });
    expect(jsonObject('```json\n{"cards":[{"kind":"goal"}]}\n```')).toEqual({ cards: [{ kind: "goal" }] });
    expect(jsonObject('Here you go: {"cards":[]} hope that helps')).toEqual({ cards: [] });
  });
  it("returns null for anything else", () => {
    expect(jsonObject("no json here")).toBeNull();
    expect(jsonObject('{"cards": [')).toBeNull();
    expect(jsonObject("[1,2]")).toBeNull();
  });
});

describe("rollForward", () => {
  const today = "2026-12-26";
  it("moves a past month to next year", () => {
    expect(rollForward("2026-03-31", today)).toBe("2027-03-31");
    expect(rollForward("2025-06-30", today)).toBe("2027-06-30");
  });
  it("leaves this month and later alone", () => {
    expect(rollForward("2026-12-02", today)).toBe("2026-12-02");
    expect(rollForward("2027-01-10", today)).toBe("2027-01-10");
    expect(rollForward(null, today)).toBeNull();
  });
  it("handles 29 February", () => {
    expect(rollForward("2024-02-29", "2026-12-26")).toBe("2027-02-28");
  });
  it("gives up on dates far in the past", () => {
    expect(rollForward("1999-01-01", today)).toBeNull();
  });
});
