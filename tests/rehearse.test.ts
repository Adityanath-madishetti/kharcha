import { describe, expect, it } from "vitest";
import {
  addDays,
  cleanChange,
  defaultMonth,
  difference,
  describeChange,
  mergeChanges,
  outlook,
  planToSave,
  rehearse,
  timesWords,
  weekday,
  type Change,
  type RBill,
} from "@/lib/rehearse";
import type { KnowledgeRow } from "@/lib/knowledge";
import { buildDemoSeed } from "@/lib/demo-seed";

const TODAY = "2027-02-27"; // a Saturday; 1 Mar 2027 is a Monday
const MARCH = "2027-03-01";

function bill(date: string, total: number, merchant: string | null, category: string, fromKnowledge = false): RBill {
  return { date, total, category, merchant, fromKnowledge, items: [{ amount: total, category }] };
}

// Eight weeks of history ending yesterday: Swiggy every Friday, chai every day.
function history(): RBill[] {
  const out: RBill[] = [];
  for (let i = 1; i <= 56; i++) {
    const d = addDays(TODAY, -i);
    out.push(bill(d, 20, "Chai stall", "dining"));
    if (weekday(d) === 5) out.push(bill(d, 400, "Swiggy", "dining"));
  }
  return out;
}

function row(p: Partial<KnowledgeRow>): KnowledgeRow {
  return {
    id: p.id ?? "k1",
    kind: p.kind ?? "commitment",
    label: p.label ?? "Rent",
    raw_text: p.raw_text ?? "",
    amount: p.amount ?? 8000,
    due_day: p.due_day ?? null,
    target_date: p.target_date ?? null,
    category: p.category ?? null,
    paid_month: p.paid_month ?? null,
    created_at: p.created_at ?? "2027-01-10T10:00:00Z",
  };
}

const base = (extra: Partial<Parameters<typeof rehearse>[0]> = {}) =>
  rehearse({ today: TODAY, month: MARCH, budget: 20000, bills: history(), knowledge: [], ...extra });

describe("habits from history", () => {
  it("finds Swiggy on Fridays and chai every day, biggest monthly cost first", () => {
    const r = base();
    expect(r.enough).toBe(true);
    const ids = r.habits.map((h) => h.id);
    expect(ids).toEqual(["swiggy", "chai-stall"]);
    const sw = r.habits[0];
    expect(sw.weekdays).toEqual([5]);
    expect(sw.amount).toBe(400);
    expect(sw.perWeek).toBe(1);
    const chai = r.habits[1];
    expect(chai.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("puts Swiggy on the Fridays of the month and chai on every day", () => {
    const r = base();
    const swDays = r.days.filter((d) => d.items.some((i) => i.id === "swiggy")).map((d) => d.date);
    expect(swDays).toEqual(["2027-03-05", "2027-03-12", "2027-03-19", "2027-03-26"]);
    expect(r.days.every((d) => d.items.some((i) => i.id === "chai-stall"))).toBe(true);
    expect(r.planned).toBe(4 * 400 + 31 * 20);
  });

  it("is deterministic", () => {
    expect(base()).toEqual(base());
  });

  it("needs two weeks of bills before it rehearses habits", () => {
    const few = history().filter((b) => b.date >= addDays(TODAY, -10));
    const r = base({ bills: few });
    expect(r.enough).toBe(false);
    expect(r.habits).toEqual([]);
    expect(r.planned).toBe(0);
  });

  it("leaves a one-off big bill out and lists it", () => {
    const r = base({ bills: [...history(), bill(addDays(TODAY, -20), 4500, "Reliance Trends", "shopping")] });
    expect(r.oneOffs).toEqual([{ label: "Reliance Trends", amount: 4500, date: addDays(TODAY, -20) }]);
    expect(r.categories.find((c) => c.key === "shopping")).toBeUndefined();
  });

  it("ignores bills added by Mark paid and rent-like categories", () => {
    const extra = [1, 2, 3].map((m) => bill(`2027-0${m}-05`, 8000, "Landlord", "rent", true));
    const r = base({ bills: [...history(), ...extra] });
    expect(r.habits.map((h) => h.id)).not.toContain("landlord");
  });
});

describe("fixed payments and goals", () => {
  it("places a monthly payment on its due day and counts goal saving", () => {
    const knowledge = [
      row({ id: "rent", due_day: 5, amount: 8000 }),
      row({ id: "goa", kind: "goal", label: "Goa", amount: 12000, target_date: "2027-05-31", created_at: "2027-02-01T00:00:00Z" }),
    ];
    const r = base({ knowledge });
    expect(r.days.find((d) => d.date === "2027-03-05")!.items.map((i) => i.label)).toContain("Rent");
    expect(r.setAside).toBe(3000); // ₹12,000 over Feb–May
    expect(r.available).toBe(20000 - 3000);
    expect(r.endBalance).toBe(17000 - (8000 + 1600 + 620));
  });

  it("this month: skips a payment already marked paid and starts tomorrow", () => {
    const knowledge = [row({ id: "rent", due_day: 5, paid_month: "2027-02-01" })];
    const r = rehearse({ today: TODAY, month: "2027-02-01", budget: 20000, bills: history(), knowledge });
    expect(r.current).toBe(true);
    expect(r.start).toBe("2027-02-28");
    expect(r.fixed).toEqual([]);
  });

  it("this month: an overdue payment lands on the first day left", () => {
    const knowledge = [row({ id: "rent", due_day: 5 })];
    const r = rehearse({ today: TODAY, month: "2027-02-01", budget: 20000, bills: history(), knowledge });
    expect(r.days[0].items.map((i) => i.label)).toContain("Rent");
  });

  it("this month counts what's already spent", () => {
    const bills = [...history(), bill("2027-02-27", 999, "Big Bazaar", "groceries")];
    const r = rehearse({ today: TODAY, month: "2027-02-01", budget: 20000, bills, knowledge: [] });
    const spent = bills.filter((b) => b.date >= "2027-02-01").reduce((s, b) => s + b.total, 0);
    expect(r.spentSoFar).toBe(spent);
  });

  it("finds the run-out day", () => {
    const r = base({ budget: 1000 });
    const first = r.days.find((d) => d.cumulative > 1000)!;
    expect(r.runOut).toBe(first.date);
    expect(outlook(r)).toContain(`runs out on ${Number(first.date.slice(8))} Mar`);
  });

  it("with no budget it says to set one", () => {
    const r = base({ budget: null });
    expect(r.available).toBeNull();
    expect(r.runOut).toBeNull();
    expect(outlook(r)).toMatch(/Set a budget/);
  });
});

describe("changes", () => {
  it("adds a one-off on its day", () => {
    const r = base({ changes: [{ type: "add_once", label: "Wedding", amount: 6000, day: 15, category: "shopping" }] });
    expect(r.days.find((d) => d.date === "2027-03-15")!.items.some((i) => i.label === "Wedding" && i.amount === 6000)).toBe(true);
    expect(r.planned).toBe(base().planned + 6000);
  });

  it("this month: a one-off on a day already gone lands on the first day left", () => {
    const r = rehearse({ today: TODAY, month: "2027-02-01", budget: 20000, bills: history(), knowledge: [], changes: [{ type: "add_once", label: "Gift", amount: 500, day: 3, category: "shopping" }] });
    expect(r.days[0].items.some((i) => i.label === "Gift")).toBe(true);
  });

  it("stops a habit, or skips its weekdays", () => {
    const stop = base({ changes: [{ type: "habit", habit: "swiggy", perWeek: 0 }] });
    expect(stop.habits[0].plannedVisits).toBe(0);
    expect(stop.habits[0].stopped).toBe(true);
    const fridays = base({ changes: [{ type: "habit", habit: "swiggy", skipWeekdays: [5] }] });
    expect(fridays.habits.find((h) => h.id === "swiggy")!.plannedVisits).toBe(0);
    const weekdays = base({ changes: [{ type: "habit", habit: "chai-stall", skipWeekdays: [1, 2, 3, 4, 5] }] });
    const chaiDays = weekdays.days.filter((d) => d.items.some((i) => i.id === "chai-stall"));
    expect(chaiDays.every((d) => [0, 6].includes(weekday(d.date)))).toBe(true);
  });

  it("once a week, only on Fridays: every Friday of the month", () => {
    const r = base({ changes: [{ type: "habit", habit: "chai-stall", perWeek: 1, skipWeekdays: [0, 1, 2, 3, 4, 6] }] });
    const days = r.days.filter((d) => d.items.some((i) => i.id === "chai-stall")).map((d) => d.date);
    expect(days).toEqual(["2027-03-05", "2027-03-12", "2027-03-19", "2027-03-26"]);
  });

  it("times a week on days with no history are shared evenly over the days left", () => {
    // Swiggy only ever on Fridays; "twice a week, but not on Fridays".
    const r = base({ changes: [{ type: "habit", habit: "swiggy", perWeek: 2, skipWeekdays: [5] }] });
    const sw = r.days.filter((d) => d.items.some((i) => i.id === "swiggy"));
    expect(sw.every((d) => weekday(d.date) !== 5)).toBe(true);
    expect(sw.length).toBeGreaterThanOrEqual(8);
    expect(sw.length).toBeLessThanOrEqual(9);
  });

  it("skipping every day stops the habit", () => {
    const r = base({ changes: [{ type: "habit", habit: "swiggy", perWeek: 1, skipWeekdays: [0, 1, 2, 3, 4, 5, 6] }] });
    expect(r.habits.find((h) => h.id === "swiggy")!.plannedVisits).toBe(0);
  });

  it("changes how often, and how much each time", () => {
    const twice = base({ changes: [{ type: "habit", habit: "swiggy", perWeek: 2 }] });
    expect(twice.habits.find((h) => h.id === "swiggy")!.plannedVisits).toBeGreaterThanOrEqual(8);
    const cheaper = base({ changes: [{ type: "habit", habit: "swiggy", amount: 250 }] });
    expect(cheaper.habits.find((h) => h.id === "swiggy")!.plannedAmount).toBe(4 * 250);
  });

  it("a cap trims the category to fit", () => {
    const r = base({ changes: [{ type: "cap", category: "dining", amount: 1500 }] });
    const dining = r.categories.find((c) => c.key === "dining")!;
    expect(dining.trimmed).toBe(true);
    expect(dining.planned).toBeLessThanOrEqual(1500.5);
    expect(r.planned).toBeLessThanOrEqual(1500.5);
  });

  it("caps on Knows you apply to the plan, not to 'as usual'", () => {
    const knowledge = [row({ id: "cap", kind: "target", label: "Eating out", category: "dining", amount: 1000 })];
    expect(base({ knowledge }).categories.find((c) => c.key === "dining")!.trimmed).toBe(false);
    expect(base({ knowledge, useCaps: true }).categories.find((c) => c.key === "dining")!.trimmed).toBe(true);
  });

  it("explains the difference with real figures", () => {
    const b = base({ budget: 2000 });
    const p = base({ budget: 2000, changes: [{ type: "habit", habit: "swiggy", perWeek: 0 }] });
    const lines = difference(b, p);
    expect(lines[0]).toBe("₹1,600 more left at the end of March.");
    expect(lines.join(" ")).toMatch(/lasts the whole month/);
  });
});

describe("cleanChange", () => {
  const ctx = { daysInMonth: 31, habitIds: ["swiggy"] };
  it("keeps well-formed changes", () => {
    expect(cleanChange({ type: "add_once", label: " Wedding ", amount: "6,000", day: "15", category: "shopping" }, ctx)).toEqual({
      type: "add_once", label: "Wedding", amount: 6000, day: 15, category: "shopping",
    });
    expect(cleanChange({ type: "habit", habit: "swiggy", skipWeekdays: [5, 1, 1, 9] }, ctx)).toEqual({ type: "habit", habit: "swiggy", skipWeekdays: [1, 5] });
    expect(cleanChange({ type: "cap", category: "dining", amount: 2000 }, ctx)).toEqual({ type: "cap", category: "dining", amount: 2000 });
  });
  it("drops anything malformed", () => {
    expect(cleanChange({ type: "add_once", label: "X", amount: -5, day: 3 }, ctx)).toBeNull();
    expect(cleanChange({ type: "add_once", label: "X", amount: 5, day: 32 }, ctx)).toBeNull();
    expect(cleanChange({ type: "add_once", label: "", amount: 5, day: 3 }, ctx)).toBeNull();
    expect(cleanChange({ type: "habit", habit: "zomato", perWeek: 1 }, ctx)).toBeNull();
    expect(cleanChange({ type: "habit", habit: "swiggy" }, ctx)).toBeNull();
    expect(cleanChange({ type: "cap", category: "luxury", amount: 5 }, ctx)).toBeNull();
    expect(cleanChange({ type: "delete_everything" }, ctx)).toBeNull();
    expect(cleanChange(null, ctx)).toBeNull();
  });
  it("an unknown category on a one-off becomes Other", () => {
    expect(cleanChange({ type: "add_once", label: "Gift", amount: 500, day: 2, category: "gifts" }, ctx)).toMatchObject({ category: "other" });
  });
});

describe("mergeChanges and words", () => {
  it("a later change to the same habit or cap replaces the earlier one", () => {
    const list: Change[] = [
      { type: "habit", habit: "swiggy", perWeek: 1 },
      { type: "cap", category: "dining", amount: 3000 },
      { type: "habit", habit: "swiggy", amount: 250 },
      { type: "cap", category: "dining", amount: 2000 },
    ];
    expect(mergeChanges(list)).toEqual([
      { type: "habit", habit: "swiggy", perWeek: 1, amount: 250 },
      { type: "cap", category: "dining", amount: 2000 },
    ]);
  });
  it("describes changes plainly", () => {
    const habits = base().habits;
    expect(describeChange({ type: "habit", habit: "swiggy", skipWeekdays: [1, 2, 3, 4, 5] }, habits, MARCH)).toBe("Swiggy: not on weekdays");
    expect(describeChange({ type: "add_once", label: "Wedding", amount: 6000, day: 15, category: "shopping" }, habits, MARCH)).toBe("Wedding: ₹6,000 on 15 Mar");
    expect(describeChange({ type: "habit", habit: "swiggy", perWeek: 0 }, habits, MARCH)).toBe("Swiggy: stopped");
  });
});

describe("defaultMonth", () => {
  it("rehearses next month in the last week", () => {
    expect(defaultMonth("2027-03-10")).toBe("2027-03-01");
    expect(defaultMonth("2027-03-25")).toBe("2027-04-01");
    expect(defaultMonth("2027-12-28")).toBe("2028-01-01");
  });
});

describe("the demo account", () => {
  it("rehearses January with rent, electricity, Goa saving and the usual habits", () => {
    const today = "2026-12-28";
    const seed = buildDemoSeed(today);
    const bills: RBill[] = seed.receipts.map((r) => ({
      date: r.receipt_date,
      total: r.total,
      category: r.category,
      merchant: r.merchant_en || r.merchant,
      fromKnowledge: !!(r.raw as Record<string, unknown> | null)?.from_knowledge,
      items: r.items,
    }));
    const r = rehearse({ today, month: defaultMonth(today), budget: 23000, bills, knowledge: seed.knowledge as unknown as KnowledgeRow[] });
    expect(r.monthLabel).toBe("January");
    expect(r.fixed.map((f) => f.label).sort()).toEqual(["Electricity", "Rent"]);
    expect(r.setAside).toBe(4000);
    expect(r.habits.map((h) => h.id)).toEqual(expect.arrayContaining(["swiggy", "chai-stall", "auto"]));
    expect(r.oneOffs.map((o) => o.amount)).toEqual([4500]);
    // Every day's total is its items plus everyday spending, and the running sum adds up.
    let sum = 0;
    for (const d of r.days) {
      const t = d.items.reduce((s, i) => s + i.amount, 0) + d.everyday;
      expect(Math.abs(t - d.total)).toBeLessThan(0.02);
      sum += d.total;
      expect(Math.abs(sum - d.cumulative)).toBeLessThan(0.05);
    }
  });
});

describe("planToSave", () => {
  it("one-off → dated payment, habit change → one note for the month, never a cap", () => {
    const changes: Change[] = [
      { type: "add_once", label: "Wedding", amount: 6000, day: 15, category: "shopping" },
      { type: "habit", habit: "swiggy", perWeek: 0 },
    ];
    const p = base({ changes, useCaps: true });
    expect(planToSave(p, changes, base().habits, [])).toEqual([
      { kind: "commitment", label: "Wedding", amount: 6000, date: "2027-03-15", category: "shopping" },
      { kind: "note", label: "Plan for March 2027", text: "Swiggy: stopped" },
    ]);
  });
  it("a cap the user asked for says which cap it replaces", () => {
    const changes: Change[] = [{ type: "cap", category: "dining", amount: 1800 }];
    const knowledge = [row({ id: "c", kind: "target", label: "Eating out", category: "dining", amount: 3000 })];
    expect(planToSave(base({ changes, useCaps: true }), changes, base().habits, knowledge)).toEqual([
      { kind: "target", label: "Dining & delivery", amount: 1800, category: "dining", replaces: 3000 },
    ]);
  });
  it("the note lists habit changes already saved too", () => {
    const kept: Change[] = [{ type: "habit", habit: "chai-stall", skipWeekdays: [0, 6] }];
    const changes: Change[] = [{ type: "habit", habit: "swiggy", perWeek: 0.5 }];
    const items = planToSave(base({ changes: [...kept, ...changes] }), changes, base().habits, [], kept);
    expect(items).toEqual([{ kind: "note", label: "Plan for March 2027", text: "Chai stall: not on weekends; Swiggy: about twice a month" }]);
  });
});

describe("timesWords", () => {
  it("says how often the way a person would", () => {
    expect(timesWords(0.1)).toBe("about once a month");
    expect(timesWords(0.47)).toBe("about twice a month");
    expect(timesWords(1)).toBe("about once a week");
    expect(timesWords(1.3)).toBe("once or twice a week");
    expect(timesWords(2)).toBe("about twice a week");
    expect(timesWords(2.4)).toBe("2 or 3 times a week");
    expect(timesWords(3.1)).toBe("about 3 times a week");
    expect(timesWords(6.9)).toBe("almost every day");
  });
});
