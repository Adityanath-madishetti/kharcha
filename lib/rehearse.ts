// Rehearse your month (D44). Lays the month out day by day *before* it
// happens, from the user's own bills: fixed payments on their dates, habits
// (Swiggy on Fridays, autos on weekdays) on the weekdays they usually fall,
// and everyday spending spread evenly. Then it says when the money runs out.
//
// Changes ("no Swiggy on weekdays", "wedding on the 15th, ₹6,000") are typed
// edits applied here by arithmetic. Sarvam 105B only turns a sentence into
// such an edit; every figure on the Plan tab comes from this file. Pure, so
// it is unit-tested.

import { categoryColor, categoryLabel, isCategory, mainCategory, spendByCategory, type CategoryKey } from "./categories";
import { monthBounds, monthName } from "./dates";
import { commitmentStatus, goalPlan, type KnowledgeRow } from "./knowledge";
import { median } from "./pricing";

const round2 = (n: number) => Math.round(n * 100) / 100;

// Rent and utilities come in as payments on Knows you, not as habits.
const LUMPY = new Set<string>(["rent", "bills"]);
export const HISTORY_DAYS = 90;
export const MIN_HISTORY_DAYS = 14;
export const MIN_HISTORY_BILLS = 5;
export const HABIT_MIN_VISITS = 3;
// A bill of at least ONE_OFF_MIN that is rare in its category, or this many
// times its category's usual bill, is a one-off (a phone bought once): it is
// listed, not rehearsed.
export const ONE_OFF_RATIO = 3;
export const ONE_OFF_MIN = 2000;
export const MAX_CHANGES = 20;
export const MAX_AMOUNT = 1e7;

export type RBill = {
  date: string; // effective date
  total: number;
  category: string | null;
  merchant: string | null; // shown name
  fromKnowledge: boolean; // added by "Mark paid": a payment, not a habit
  items: { amount: number | null; category: string | null }[];
};

export type Change =
  | { type: "add_once"; label: string; amount: number; day: number; category: CategoryKey }
  | { type: "habit"; habit: string; perWeek?: number; amount?: number; skipWeekdays?: number[] }
  | { type: "cap"; category: CategoryKey; amount: number };

export type RehearseInput = {
  today: string;
  month: string; // first day of the month being rehearsed: this month or a later one
  budget: number | null;
  bills: RBill[]; // at least the last 90 days, and this month so far
  knowledge: KnowledgeRow[];
  changes?: Change[];
  useCaps?: boolean; // apply the spending caps on Knows you (the plan); off for "as usual"
};

export type Habit = {
  id: string;
  key: string; // the grouping key of its bills
  label: string;
  category: CategoryKey;
  amount: number; // usual bill, the median
  perWeek: number; // how often, from the history
  weekdays: number[]; // 0 = Sunday; the days it usually falls on
  rates: number[]; // expected visits on each weekday
  visits: number; // bills in the history
};

export type PlannedItem = { kind: "fixed" | "habit" | "once"; id: string; label: string; amount: number; category: string };
export type Day = { date: string; items: PlannedItem[]; everyday: number; total: number; cumulative: number };
export type HabitView = Habit & { plannedVisits: number; plannedAmount: number; changed: boolean; stopped: boolean };
export type CategoryView = { key: CategoryKey; label: string; color: string; soFar: number; planned: number; cap: number | null; trimmed: boolean };

export type Rehearsal = {
  month: string;
  monthLabel: string;
  current: boolean; // the rest of this month, not a whole later month
  start: string;
  end: string;
  budget: number | null;
  spentSoFar: number; // this month, before the window (0 for a later month)
  setAside: number; // goal saving this month
  goalLabel: string | null;
  available: number | null; // budget − spent so far − goal saving: what day-to-day spending can use
  days: Day[];
  planned: number; // everything rehearsed in the window
  endBalance: number | null; // available − planned
  runOut: string | null; // first day the rehearsed spending passes what's available
  habits: HabitView[];
  categories: CategoryView[];
  fixed: PlannedItem[];
  everydayPerDay: number;
  oneOffs: { label: string; amount: number; date: string }[]; // past bills left out of the rehearsal
  historyDays: number;
  enough: boolean; // enough history to rehearse habits
};

// ── dates ──────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => fromMs(toMs(iso) + n * DAY_MS);
export const weekday = (iso: string) => new Date(toMs(iso)).getUTCDay();
const daysBetween = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY_MS);

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// The month to rehearse by default: this one, unless a week or less is left.
export function defaultMonth(today: string) {
  const m = monthBounds(today);
  return m.daysLeft <= 7 ? m.next : m.start;
}

export const nextMonth = (month: string) => monthBounds(month).next;

// ── habits from history ────────────────────────────────────────────────────

export function slug(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "habit"
  );
}

const billCategory = (b: RBill) => mainCategory(b.items, b.category);
// Bills of one habit: the same shop, or, with no shop named, the same category.
const groupKey = (b: RBill) => (b.merchant?.trim() ? `m:${b.merchant.trim().toLowerCase()}` : `c:${billCategory(b)}`);

type History = { from: string; to: string; days: number; bills: RBill[]; oneOffs: RBill[] };

function history(bills: RBill[], today: string): History {
  const to = addDays(today, -1); // up to yesterday: today may be only half logged
  const earliest = addDays(today, -HISTORY_DAYS);
  const inRange = bills.filter((b) => b.date >= earliest && b.date <= to && !b.fromKnowledge && b.total > 0);
  const first = inRange.reduce((min, b) => (b.date < min ? b.date : min), to);
  const days = inRange.length ? daysBetween(first, to) + 1 : 0;
  // One-offs: far bigger than the category's usual bill.
  const byCat = new Map<string, number[]>();
  for (const b of inRange) {
    const k = billCategory(b);
    byCat.set(k, [...(byCat.get(k) ?? []), b.total]);
  }
  const oneOffs: RBill[] = [];
  const kept: RBill[] = [];
  for (const b of inRange) {
    const same = byCat.get(billCategory(b)) ?? [];
    const others = [...same];
    others.splice(others.indexOf(b.total), 1);
    // Big, and either rare in its category or far above its usual bill.
    const big = b.total >= ONE_OFF_MIN && (same.length < HABIT_MIN_VISITS || b.total >= median(others) * ONE_OFF_RATIO);
    (big ? oneOffs : kept).push(b);
  }
  return { from: inRange.length ? first : to, to, days, bills: kept, oneOffs };
}

// How many of each weekday fall in [from, from + days).
function weekdayCounts(from: string, days: number) {
  const n = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < days; i++) n[weekday(addDays(from, i))]++;
  return n;
}

export function findHabits(h: History): Habit[] {
  if (h.days < MIN_HISTORY_DAYS) return [];
  const groups = new Map<string, RBill[]>();
  for (const b of h.bills) {
    const cat = billCategory(b);
    if (LUMPY.has(cat)) continue;
    const key = groupKey(b);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  const occurrences = weekdayCounts(h.from, h.days);
  const habits: Habit[] = [];
  const used = new Set<string>();
  for (const [key, bills] of groups) {
    if (bills.length < HABIT_MIN_VISITS) continue;
    const weeks = new Set(bills.map((b) => Math.floor(daysBetween(h.from, b.date) / 7)));
    if (weeks.size < 2) continue;
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const b of bills) counts[weekday(b.date)]++;
    const rates = counts.map((c, w) => (occurrences[w] ? c / occurrences[w] : 0));
    const cats = new Map<CategoryKey, number>();
    for (const b of bills) cats.set(billCategory(b), (cats.get(billCategory(b)) ?? 0) + 1);
    const category = [...cats.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const label = key.startsWith("m:") ? bills[bills.length - 1].merchant!.trim() : categoryLabel(category);
    let id = slug(label);
    while (used.has(id)) id = `${id}-2`;
    used.add(id);
    const perWeek = round2((bills.length / h.days) * 7);
    // The days it "usually" falls on: at least half its average daily rate.
    const avg = bills.length / 7;
    const weekdays = counts.map((c, w) => ({ c, w })).filter(({ c }) => c > 0 && c >= avg * 0.5).map(({ w }) => w);
    habits.push({ id, key, label, category, amount: Math.round(median(bills.map((b) => b.total))), perWeek, weekdays, rates, visits: bills.length });
  }
  // Biggest monthly cost first.
  return habits.sort((a, b) => b.amount * b.perWeek - a.amount * a.perWeek);
}

// Everyday spending not explained by a habit, per category per day.
function everydayRates(h: History, habits: Habit[]) {
  const out = new Map<CategoryKey, number>();
  if (h.days < MIN_HISTORY_DAYS) return out;
  const keys = new Set(habits.map((x) => x.key));
  const rest = h.bills.filter((b) => !keys.has(groupKey(b)));
  for (const c of spendByCategory(rest.map((b) => ({ total: b.total, category: b.category, line_items: b.items })))) {
    if (LUMPY.has(c.key)) continue;
    out.set(c.key, round2(c.amount / h.days));
  }
  return out;
}

// ── changes ────────────────────────────────────────────────────────────────

const money = (v: unknown) => {
  const n = typeof v === "string" ? Number(v.replace(/[,₹\s]/g, "")) : v;
  return typeof n === "number" && Number.isFinite(n) && n > 0 && n <= MAX_AMOUNT ? Math.round(n) : null;
};
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

// Keeps a change only if every field is well-formed for this month and these
// habits, whoever produced it (the model or the browser).
export function cleanChange(raw: unknown, ctx: { daysInMonth: number; habitIds: string[] }): Change | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.type === "add_once") {
    const amount = money(r.amount);
    const day = typeof r.day === "string" ? Number(r.day) : r.day;
    const label = text(r.label, 60);
    if (amount == null || !label || typeof day !== "number" || !Number.isInteger(day) || day < 1 || day > ctx.daysInMonth) return null;
    return { type: "add_once", label, amount, day, category: isCategory(r.category) ? r.category : "other" };
  }
  if (r.type === "habit") {
    const habit = typeof r.habit === "string" ? r.habit : "";
    if (!ctx.habitIds.includes(habit)) return null;
    const out: Change = { type: "habit", habit };
    const pw = typeof r.perWeek === "string" ? Number(r.perWeek) : r.perWeek;
    if (typeof pw === "number" && Number.isFinite(pw) && pw >= 0 && pw <= 35) out.perWeek = round2(pw);
    const amount = money(r.amount);
    if (amount != null) out.amount = amount;
    if (Array.isArray(r.skipWeekdays)) {
      const days = [...new Set(r.skipWeekdays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
      if (days.length) out.skipWeekdays = days;
    }
    return out.perWeek == null && out.amount == null && !out.skipWeekdays ? null : out;
  }
  if (r.type === "cap") {
    const amount = money(r.amount);
    if (!isCategory(r.category) || amount == null) return null;
    return { type: "cap", category: r.category, amount };
  }
  return null;
}

// Later changes to the same habit field, or the same cap, replace earlier ones.
export function mergeChanges(list: Change[]): Change[] {
  const out: Change[] = [];
  for (const c of list) {
    if (c.type === "cap") {
      const i = out.findIndex((o) => o.type === "cap" && o.category === c.category);
      if (i >= 0) out.splice(i, 1);
    }
    if (c.type === "habit") {
      const prev = out.find((o) => o.type === "habit" && o.habit === c.habit) as Extract<Change, { type: "habit" }> | undefined;
      if (prev) {
        Object.assign(prev, Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)));
        continue;
      }
    }
    out.push({ ...c });
  }
  return out.slice(-MAX_CHANGES);
}

// ── the rehearsal ──────────────────────────────────────────────────────────

export function rehearse(input: RehearseInput): Rehearsal {
  const { today } = input;
  const m = monthBounds(input.month);
  const current = input.month === monthBounds(today).start;
  const end = addDays(m.next, -1);
  const start = current ? addDays(today, 1) : input.month;
  const windowDays = Math.max(0, daysBetween(start, end) + 1);
  const ref = current ? today : input.month; // the day Knows-you maths is done for
  const changes = mergeChanges(input.changes ?? []);

  // Money already spent this month (a later month starts from nothing).
  const thisMonth = current ? input.bills.filter((b) => b.date >= input.month && b.date <= today) : [];
  const spentSoFar = round2(thisMonth.reduce((s, b) => s + b.total, 0));
  const soFarBy = new Map<string, number>(
    spendByCategory(thisMonth.map((b) => ({ total: b.total, category: b.category, line_items: b.items }))).map((c) => [c.key, c.amount]),
  );

  // Goal saving this month.
  const goals = input.knowledge.map((r) => goalPlan(r, ref)).filter((g) => g && g.counts && g.perMonth);
  const setAside = round2(goals.reduce((s, g) => s + (g!.perMonth ?? 0), 0));
  const goalLabel = goals.length === 1 ? goals[0]!.label : null;

  // Fixed payments falling in the window.
  const fixed: (PlannedItem & { date: string })[] = [];
  for (const row of input.knowledge) {
    const st = commitmentStatus(row, ref);
    if (!st || !st.counts) continue;
    const date = st.dueDate && st.dueDate >= start ? st.dueDate : start; // overdue or "any day": the first day
    if (date > end) continue;
    fixed.push({ kind: "fixed", id: st.id, label: st.label, amount: st.amount, category: st.category ?? "bills", date });
  }

  // Habits and everyday spending from the history.
  const h = history(input.bills, today);
  const enough = h.days >= MIN_HISTORY_DAYS && h.bills.length >= MIN_HISTORY_BILLS;
  const found = enough ? findHabits(h) : [];
  const everyday = enough ? everydayRates(h, found) : new Map<CategoryKey, number>();

  // Apply habit changes.
  const habits = found.map((hb) => {
    const c = changes.find((x) => x.type === "habit" && x.habit === hb.id) as Extract<Change, { type: "habit" }> | undefined;
    let rates = [...hb.rates];
    let amount = hb.amount;
    // Skipped days go first; a times-a-week figure is then fitted into the
    // days left ("once a week, only on Fridays" = every Friday, not a quarter
    // of the old spread). Days left with no history share it evenly.
    if (c?.skipWeekdays) for (const w of c.skipWeekdays) rates[w] = 0;
    if (c?.perWeek != null) {
      const now = rates.reduce((s, r) => s + r, 0);
      const open = [0, 1, 2, 3, 4, 5, 6].filter((w) => !c.skipWeekdays?.includes(w));
      if (c.perWeek === 0 || !open.length) rates = rates.map(() => 0);
      else if (now > 0) rates = rates.map((r) => (r * c.perWeek!) / now);
      else rates = rates.map((_, w) => (open.includes(w) ? c.perWeek! / open.length : 0));
    }
    if (c?.amount != null) amount = c.amount;
    return { hb, rates, amount, changed: !!c };
  });

  // Lay out the days.
  const once = changes.filter((c): c is Extract<Change, { type: "add_once" }> => c.type === "add_once");
  const acc = habits.map(() => 0.5); // dithering: a visit lands when the running expectation passes a whole one
  const raw: { date: string; items: PlannedItem[]; everydayBy: Map<CategoryKey, number> }[] = [];
  for (let i = 0; i < windowDays; i++) {
    const date = addDays(start, i);
    const items: PlannedItem[] = fixed.filter((f) => f.date === date).map(({ date: _d, ...f }) => (void _d, f));
    for (const o of once) {
      const day = Math.min(o.day, m.daysInMonth);
      const oDate = `${input.month.slice(0, 8)}${String(day).padStart(2, "0")}`;
      const placed = oDate < start ? start : oDate; // a date already gone this month: the first day left
      if (placed === date) items.push({ kind: "once", id: `once-${slug(o.label)}-${o.day}`, label: o.label, amount: o.amount, category: o.category });
    }
    const w = weekday(date);
    habits.forEach((x, j) => {
      acc[j] += x.rates[w];
      while (acc[j] >= 1) {
        acc[j] -= 1;
        items.push({ kind: "habit", id: x.hb.id, label: x.hb.label, amount: x.amount, category: x.hb.category });
      }
    });
    raw.push({ date, items, everydayBy: new Map(everyday) });
  }

  // Caps: the plan keeps a category inside its cap by trimming its habits and
  // everyday spending in proportion. "As usual" doesn't.
  const caps = new Map<CategoryKey, number>();
  if (input.useCaps) {
    for (const r of input.knowledge) {
      if (r.kind === "target" && isCategory(r.category) && r.amount != null && Number(r.amount) > 0) caps.set(r.category, Number(r.amount));
    }
  }
  for (const c of changes) if (c.type === "cap") caps.set(c.category, c.amount);

  const flexPlanned = new Map<CategoryKey, number>();
  for (const d of raw) {
    for (const it of d.items) if (it.kind === "habit" && isCategory(it.category)) flexPlanned.set(it.category, (flexPlanned.get(it.category) ?? 0) + it.amount);
    for (const [k, v] of d.everydayBy) flexPlanned.set(k, (flexPlanned.get(k) ?? 0) + v);
  }
  const fixedBy = new Map<string, number>();
  for (const d of raw) for (const it of d.items) if (it.kind !== "habit") fixedBy.set(it.category, (fixedBy.get(it.category) ?? 0) + it.amount);
  const factor = new Map<CategoryKey, number>();
  for (const [k, cap] of caps) {
    const flex = flexPlanned.get(k) ?? 0;
    const room = Math.max(0, cap - (soFarBy.get(k) ?? 0) - (fixedBy.get(k) ?? 0));
    if (flex > room && flex > 0) factor.set(k, room / flex);
  }

  let cumulative = 0;
  const days: Day[] = raw.map((d) => {
    const items = d.items.map((it) => {
      const f = it.kind === "habit" && isCategory(it.category) ? factor.get(it.category) : undefined;
      return f == null ? it : { ...it, amount: round2(it.amount * f) };
    }).filter((it) => it.amount > 0);
    let everydaySum = 0;
    for (const [k, v] of d.everydayBy) everydaySum += v * (factor.get(k) ?? 1);
    const total = round2(items.reduce((s, it) => s + it.amount, 0) + everydaySum);
    cumulative = round2(cumulative + total);
    return { date: d.date, items, everyday: round2(everydaySum), total, cumulative };
  });

  const planned = days.length ? days[days.length - 1].cumulative : 0;
  const available = input.budget == null ? null : round2(input.budget - spentSoFar - setAside);
  const runOut = available == null ? null : (days.find((d) => d.cumulative > available)?.date ?? null);

  const habitViews: HabitView[] = habits.map((x) => {
    const f = factor.get(x.hb.category) ?? 1;
    let plannedVisits = 0;
    for (const d of days) plannedVisits += d.items.filter((it) => it.kind === "habit" && it.id === x.hb.id).length;
    return {
      ...x.hb,
      amount: x.amount,
      plannedVisits,
      plannedAmount: round2(plannedVisits * x.amount * f),
      changed: x.changed,
      stopped: x.rates.every((r) => r === 0),
    };
  });

  const catKeys = new Set<CategoryKey>();
  for (const d of raw) {
    for (const it of d.items) if (isCategory(it.category)) catKeys.add(it.category);
    for (const [k] of d.everydayBy) catKeys.add(k);
  }
  for (const k of caps.keys()) catKeys.add(k);
  const categories: CategoryView[] = [...catKeys]
    .map((key) => {
      let plannedCat = 0;
      for (const d of raw) {
        for (const it of d.items) if (it.category === key) plannedCat += it.kind === "habit" ? it.amount * (factor.get(key) ?? 1) : it.amount;
        plannedCat += (d.everydayBy.get(key) ?? 0) * (factor.get(key) ?? 1);
      }
      return {
        key,
        label: categoryLabel(key),
        color: categoryColor(key),
        soFar: round2(soFarBy.get(key) ?? 0),
        planned: round2(plannedCat),
        cap: caps.get(key) ?? null,
        trimmed: factor.has(key),
      };
    })
    .filter((c) => c.planned > 0 || c.cap != null)
    .sort((a, b) => b.soFar + b.planned - (a.soFar + a.planned));

  return {
    month: input.month,
    monthLabel: monthName(input.month),
    current,
    start,
    end,
    budget: input.budget,
    spentSoFar,
    setAside,
    goalLabel,
    available,
    days,
    planned,
    endBalance: available == null ? null : round2(available - planned),
    runOut,
    habits: habitViews,
    categories,
    fixed: fixed.map(({ date: _d, ...f }) => (void _d, f)),
    everydayPerDay: round2([...everyday.values()].reduce((s, v) => s + v, 0)),
    oneOffs: h.oneOffs.map((b) => ({ label: b.merchant || categoryLabel(billCategory(b)), amount: b.total, date: b.date })),
    historyDays: h.days,
    enough,
  };
}

// ── words around the figures (code-written, so every number is real) ───────

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))} ${monthName(iso).slice(0, 3)}`;

export function outlook(r: Rehearsal): string {
  if (r.available == null) return "Set a budget on Khata and Kharcha can rehearse your month against it.";
  if (r.endBalance == null) return "";
  if (r.runOut) {
    const short = -r.endBalance;
    return r.setAside > 0 && short <= r.setAside
      ? `Money for spending runs out on ${dayLabel(r.runOut)}. The rest would come out of your ${r.goalLabel ?? "goal"} saving: ${inr(short)} of it.`
      : `Money runs out on ${dayLabel(r.runOut)}, ${inr(short)} short by the end of ${r.monthLabel}.`;
  }
  return `It lasts the month, with ${inr(r.endBalance)} to spare${r.setAside > 0 ? ` after your ${r.goalLabel ?? "goal"} saving` : ""}.`;
}

// What the changes did, against the month "as usual".
export function difference(base: Rehearsal, plan: Rehearsal): string[] {
  const out: string[] = [];
  if (base.endBalance == null || plan.endBalance == null) return out;
  const delta = round2(plan.endBalance - base.endBalance);
  if (Math.abs(delta) >= 1) out.push(delta > 0 ? `${inr(delta)} more left at the end of ${plan.monthLabel}.` : `${inr(-delta)} less left at the end of ${plan.monthLabel}.`);
  if (base.runOut && !plan.runOut) out.push(`Money now lasts the whole month (it ran out on ${dayLabel(base.runOut)}).`);
  else if (base.runOut && plan.runOut && plan.runOut !== base.runOut) out.push(`Money now runs out on ${dayLabel(plan.runOut)}, not ${dayLabel(base.runOut)}.`);
  else if (!base.runOut && plan.runOut) out.push(`Money would now run out on ${dayLabel(plan.runOut)}.`);
  return out;
}

export function describeChange(c: Change, habits: Habit[], month: string): string {
  if (c.type === "add_once") return `${c.label}: ${inr(c.amount)} on ${dayLabel(`${month.slice(0, 8)}${String(c.day).padStart(2, "0")}`)}`;
  if (c.type === "cap") return `${categoryLabel(c.category)}: at most ${inr(c.amount)} a month`;
  const h = habits.find((x) => x.id === c.habit);
  const name = h?.label ?? c.habit;
  const parts: string[] = [];
  if (c.perWeek === 0) parts.push("stopped");
  else if (c.perWeek != null) parts.push(timesWords(c.perWeek));
  if (c.skipWeekdays) parts.push(`not on ${skipWords(c.skipWeekdays)}`);
  if (c.amount != null) parts.push(`${inr(c.amount)} each`);
  return `${name}: ${parts.join(", ")}`;
}

// "2 a week", or for less than once a week "about 3 a month".
// How often, in words a person would say: "about twice a week",
// "once or twice a week", "about 3 times a month".
export function timesWords(perWeek: number) {
  const n = (k: number) => (k === 1 ? "once" : k === 2 ? "twice" : `${k} times`);
  if (perWeek >= 6.5) return "almost every day";
  if (perWeek >= 1) {
    const lo = Math.floor(perWeek), hi = Math.ceil(perWeek);
    if (perWeek - lo < 0.25) return `about ${n(lo)} a week`;
    if (hi - perWeek < 0.25) return `about ${n(hi)} a week`;
    return `${lo === 1 ? "once" : lo} or ${hi === 2 ? "twice" : hi} times a week`.replace("once or twice times", "once or twice");
  }
  const month = Math.max(1, Math.round((perWeek * 30) / 7));
  return `about ${n(month)} a month`;
}

// The half-as-often change the Plan screen offers for a habit.
export function halfAsOften(h: { id: string; perWeek: number }): Change {
  return { type: "habit", habit: h.id, perWeek: Math.round((h.perWeek / 2) * 100) / 100 };
}

function skipWords(days: number[]) {
  const s = days.join(",");
  if (s === "1,2,3,4,5") return "weekdays";
  if (s === "0,6") return "weekends";
  return days.map((d) => WEEKDAY_NAMES[d].slice(0, 3)).join(", ");
}

// ── locking in the plan ────────────────────────────────────────────────────

// What "Lock in the plan" saves, as ordinary Knows-you cards:
// - a one-off becomes a payment dated in the planned month (it counts only then);
// - a cap the user asked for becomes a monthly spending cap (from now on; it
//   replaces the one already set for that category, and says so);
// - habit changes become one "Keep in mind" note for the month ("Plan for
//   January: Swiggy only on Fridays"), which Ask reads. They are not turned
//   into caps: a cap would change this month too and other habits with it.
export type SaveItem =
  | { kind: "commitment"; label: string; amount: number; date: string; category: CategoryKey }
  | { kind: "target"; label: string; amount: number; category: CategoryKey; replaces: number | null }
  | { kind: "note"; label: string; text: string };

export const planNoteLabel = (month: string) => `Plan for ${monthName(month)} ${month.slice(0, 4)}`;

export function planToSave(plan: Rehearsal, changes: Change[], habits: Habit[], knowledge: KnowledgeRow[], kept: Change[] = []): SaveItem[] {
  const merged = mergeChanges(changes);
  const m = monthBounds(plan.month);
  const out: SaveItem[] = [];
  for (const c of merged) {
    if (c.type !== "add_once") continue;
    const day = Math.min(c.day, m.daysInMonth);
    const date = `${plan.month.slice(0, 8)}${String(day).padStart(2, "0")}`;
    out.push({ kind: "commitment", label: c.label, amount: c.amount, date: date < plan.start && plan.current ? plan.start : date, category: c.category });
  }
  for (const c of merged) {
    if (c.type !== "cap") continue;
    const existing = knowledge.find((r) => r.kind === "target" && r.category === c.category && r.amount != null);
    out.push({ kind: "target", label: categoryLabel(c.category), amount: c.amount, category: c.category, replaces: existing ? Number(existing.amount) : null });
  }
  if (merged.some((c) => c.type === "habit")) {
    const all = mergeChanges([...kept, ...merged]).filter((c) => c.type === "habit");
    out.push({ kind: "note", label: planNoteLabel(plan.month), text: all.map((c) => describeChange(c, habits, plan.month)).join("; ").slice(0, 480) });
  }
  return out;
}
