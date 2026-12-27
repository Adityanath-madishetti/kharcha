// The Analysis tab's findings. Every figure on the tab is worked out here, by
// plain arithmetic over the user's own bills, budget and Knows-you cards; Sarvam
// 105B only words one short note about the biggest finding, and may repeat
// nothing but these numbers (D35). Pure, so it is unit-tested.
//
// Principles (from the research behind D35):
// - Compare the user with their own past, like for like: the 1st to today this
//   month against the 1st to the same day last month, never a part month
//   against a whole one.
// - Habits are flexible spending: rent, bills, and bills Kharcha added when a
//   payment was marked paid are left out of pace and "what moved".
// - Every card has a minimum amount of data. Below it the card stays hidden or
//   says it's too early; it never guesses from one or two bills.

import { spendByCategory, categoryLabel, isCategory, type CategoryKey } from "./categories";
import { parseQuantity, priceFlag, type Purchase } from "./pricing";
import { leftToSpend } from "./budget";
import { monthName } from "./dates";

const round2 = (n: number) => Math.round(n * 100) / 100;

// Categories whose spend comes in lumps, not habits.
const LUMPY = new Set<string>(["rent", "bills"]);
// Categories not worth projecting a month-end pace for.
const UNPACED = new Set<string>(["rent", "bills", "education", "health"]);

export type AItem = { key: string | null; name: string; amount: number | null; quantity: string | null; category: string | null };
export type AReceipt = {
  id: string;
  date: string; // effective date, YYYY-MM-DD
  createdAt: string;
  total: number;
  category: string | null;
  merchant: string | null; // shown name, English when known
  source: string; // photo | voice | manual
  fromKnowledge: boolean; // added by "Mark paid"
  items: AItem[];
};
export type ATarget = { id: string; label: string; category: string; amount: number };

export type AnalysisInput = {
  today: string;
  budget: number | null; // this month
  committed: number; // payments still due this month (Knows you)
  setAside: number; // goal set-asides this month
  targets: ATarget[];
  receipts: AReceipt[]; // this month and last month, at least
  history?: AReceipt[]; // older bills, for price memory only
};

// ---------- the month ----------

function monthOf(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const prevStart = `${prevY}-${String(prevM).padStart(2, "0")}-01`;
  const prevDays = new Date(Date.UTC(prevY, prevM, 0)).getUTCDate();
  // "The same day last month", clamped: 31 Mar compares with 28/29 Feb.
  const prevSameDay = `${prevStart.slice(0, 8)}${String(Math.min(d, prevDays)).padStart(2, "0")}`;
  return { start, prevStart, prevSameDay, daysInMonth, prevDays, day: d, daysLeft: daysInMonth - d + 1 };
}

const flexible = (r: AReceipt) => !r.fromKnowledge;

// Amount of a receipt in flexible categories (rent and bills taken out).
function flexAmount(r: AReceipt) {
  if (!flexible(r)) return 0;
  return spendByCategory([toSpend(r)]).filter((c) => !LUMPY.has(c.key)).reduce((s, c) => s + c.amount, 0);
}

function toSpend(r: AReceipt) {
  return { total: r.total, category: r.category, line_items: r.items.map((i) => ({ amount: i.amount, category: i.category })) };
}

// ---------- card 1: month pace ----------

export const PACE_MIN_DAY = 7;
export const PACE_MIN_ENTRIES = 5;

export type Pace = {
  state: "no_budget" | "early" | "on_track" | "runs_out" | "over";
  day: number;
  daysInMonth: number;
  daysLeft: number;
  entries: number;
  budget: number | null;
  spent: number; // all spending this month so far
  flexSpent: number; // flexible spending this month so far
  lastSameDay: number | null; // flexible spending last month to the same day, when last month has data
  left: number | null; // left to spend now (same as Home)
  perDay: number | null;
  rate: number | null; // day-to-day (flexible) spending per day so far, rounded
  runOutDay: number | null; // day of this month the money runs out at this pace
  projectedShort: number | null; // how far below zero by month end at this pace
  goalAtRisk: number | null; // part of this month's goal set-aside that pace would eat
  daily: number[]; // cumulative spending by day this month, index 0 = day 1, up to today
  lastDaily: number[]; // cumulative spending by day last month, full month
};

function cumulative(receipts: AReceipt[], start: string, days: number) {
  const perDay = new Array<number>(days).fill(0);
  for (const r of receipts) {
    if (r.date.slice(0, 7) !== start.slice(0, 7)) continue;
    const d = Number(r.date.slice(8, 10));
    if (d >= 1 && d <= days) perDay[d - 1] += Number(r.total) || 0;
  }
  let run = 0;
  return perDay.map((v) => (run = round2(run + v)));
}

export function pace(input: AnalysisInput): Pace {
  const m = monthOf(input.today);
  const thisMonth = input.receipts.filter((r) => r.date >= m.start && r.date <= input.today);
  const lastToSameDay = input.receipts.filter((r) => r.date >= m.prevStart && r.date <= m.prevSameDay);
  const lastMonthAll = input.receipts.filter((r) => r.date >= m.prevStart && r.date < m.start);
  const spent = round2(thisMonth.reduce((s, r) => s + (Number(r.total) || 0), 0));
  const flexSpent = round2(thisMonth.reduce((s, r) => s + flexAmount(r), 0));
  const lastSameDay = lastMonthAll.length >= 3 ? round2(lastToSameDay.reduce((s, r) => s + flexAmount(r), 0)) : null;
  const { left, perDay } = leftToSpend({ budget: input.budget, spent, daysLeft: m.daysLeft, committed: input.committed, setAside: input.setAside });
  const base = {
    day: m.day,
    daysInMonth: m.daysInMonth,
    daysLeft: m.daysLeft,
    entries: thisMonth.length,
    budget: input.budget,
    spent,
    flexSpent,
    lastSameDay,
    left,
    perDay,
    rate: m.day > 0 && thisMonth.length ? Math.round(flexSpent / m.day) : null,
    runOutDay: null,
    projectedShort: null,
    goalAtRisk: null,
    daily: cumulative(thisMonth, m.start, m.day),
    lastDaily: cumulative(lastMonthAll, m.prevStart, m.prevDays),
  };
  if (input.budget == null || left == null) return { ...base, state: "no_budget" };
  if (left < 0) return { ...base, state: "over", projectedShort: round2(-left) };
  if (m.day < PACE_MIN_DAY || thisMonth.length < PACE_MIN_ENTRIES) return { ...base, state: "early" };

  // Flexible spending per day so far, carried over the days left. Today counts
  // as one of them, as on Home ("₹522 left for 4 days"), so a reader can check
  // it: left − days left × rate = how short. The money covers floor(left/rate)
  // whole days from today and runs out on the day after those.
  // The rounded rate the card shows, so the reader's sum comes out exact.
  const rate = Math.round(flexSpent / m.day);
  const projectedLeft = left - rate * m.daysLeft;
  if (projectedLeft >= 0 || rate <= 0) return { ...base, state: "on_track" };
  const runOutDay = Math.min(m.daysInMonth, m.day + Math.floor(left / rate));
  const projectedShort = Math.round(-projectedLeft);
  const goalAtRisk = input.setAside > 0 ? Math.round(Math.min(projectedShort, input.setAside)) : null;
  return { ...base, state: "runs_out", runOutDay, projectedShort, goalAtRisk };
}

// ---------- card 5: spending caps ----------

export type CapStatus = {
  id: string;
  label: string;
  category: string;
  categoryLabel: string;
  cap: number;
  spent: number;
  evenToday: number; // where an even pace would be by today
  state: "over" | "pace_over" | "inside";
  passDay: number | null; // day of the month the cap would be passed at this pace
};

export const CAP_MIN_DAY = 10;
export const CAP_MIN_ENTRIES = 3;

export function caps(input: AnalysisInput): CapStatus[] {
  const m = monthOf(input.today);
  const thisMonth = input.receipts.filter((r) => r.date >= m.start && r.date <= input.today && flexible(r));
  const byCat = new Map(spendByCategory(thisMonth.map(toSpend)).map((c) => [c.key as string, c.amount]));
  const entriesIn = (cat: string) =>
    thisMonth.filter((r) => r.items.some((i) => i.category === cat) || (r.items.length === 0 && r.category === cat)).length;
  return input.targets
    .filter((t) => isCategory(t.category) && t.amount > 0)
    .map((t) => {
      const spent = round2(byCat.get(t.category) ?? 0);
      const evenToday = Math.round((t.amount * m.day) / m.daysInMonth);
      const base = { id: t.id, label: t.label, category: t.category, categoryLabel: categoryLabel(t.category), cap: t.amount, spent, evenToday, passDay: null };
      if (spent > t.amount) return { ...base, state: "over" as const };
      const canProject = m.day >= CAP_MIN_DAY && !UNPACED.has(t.category) && entriesIn(t.category) >= CAP_MIN_ENTRIES && spent > 0;
      if (canProject) {
        // Same rule as pace: today counts as a spending day.
        const rate = spent / m.day;
        const passDay = m.day + Math.ceil((t.amount - spent) / rate) - 1;
        if (passDay <= m.daysInMonth) return { ...base, state: "pace_over" as const, passDay };
      }
      return { ...base, state: "inside" as const };
    })
    .sort((a, b) => rank(a.state) - rank(b.state) || b.spent / b.cap - a.spent / a.cap);
}
const rank = (s: CapStatus["state"]) => (s === "over" ? 0 : s === "pace_over" ? 1 : 2);

// ---------- card 2: what moved ----------

export const MOVED_MIN_LAST_ENTRIES = 10;
export const MOVED_MIN_RISE = 200;
export const MOVED_MIN_RATIO = 1.2;
export const ITEMS_MIN_BILLS = 3;
export const ITEM_MIN_RISE = 50;

export type ItemMove = {
  name: string;
  now: number;
  before: number;
  rise: number;
  // Split of the rise, when both periods have quantities in the same unit:
  fromPrice: number | null; // prices changed: (p_now − p_before) × q_now
  fromQuantity: number | null; // bought more or less: p_before × (q_now − q_before)
};
export type Moved = {
  category: CategoryKey;
  categoryLabel: string;
  now: number;
  before: number;
  rise: number;
  items: ItemMove[]; // empty when there isn't enough itemised data
};

export function moved(input: AnalysisInput): Moved | null {
  const m = monthOf(input.today);
  const now = input.receipts.filter((r) => r.date >= m.start && r.date <= input.today && flexible(r));
  const before = input.receipts.filter((r) => r.date >= m.prevStart && r.date <= m.prevSameDay && flexible(r));
  const lastMonthEntries = input.receipts.filter((r) => r.date >= m.prevStart && r.date < m.start && flexible(r)).length;
  if (lastMonthEntries < MOVED_MIN_LAST_ENTRIES) return null;

  const nowBy = new Map(spendByCategory(now.map(toSpend)).map((c) => [c.key as string, c.amount]));
  const beforeBy = new Map(spendByCategory(before.map(toSpend)).map((c) => [c.key as string, c.amount]));
  let best: { cat: string; rise: number } | null = null;
  for (const [cat, amt] of nowBy) {
    if (LUMPY.has(cat)) continue;
    const prev = beforeBy.get(cat) ?? 0;
    const rise = amt - prev;
    if (rise >= MOVED_MIN_RISE && amt >= prev * MOVED_MIN_RATIO && (!best || rise > best.rise)) best = { cat, rise };
  }
  if (!best) return null;
  const cat = best.cat as CategoryKey;
  return {
    category: cat,
    categoryLabel: categoryLabel(cat),
    now: round2(nowBy.get(cat) ?? 0),
    before: round2(beforeBy.get(cat) ?? 0),
    rise: Math.round(best.rise),
    items: itemMoves(now, before, cat),
  };
}

function itemMoves(now: AReceipt[], before: AReceipt[], cat: string): ItemMove[] {
  const linesIn = (rs: AReceipt[]) => rs.flatMap((r) => r.items.filter((i) => i.category === cat && i.key && (Number(i.amount) || 0) > 0));
  const billsWith = (rs: AReceipt[]) => rs.filter((r) => r.items.some((i) => i.category === cat && i.key)).length;
  if (billsWith(now) < ITEMS_MIN_BILLS || billsWith(before) < ITEMS_MIN_BILLS) return [];
  const group = (lines: AItem[]) => {
    const g = new Map<string, AItem[]>();
    for (const l of lines) g.set(l.key!, [...(g.get(l.key!) ?? []), l]);
    return g;
  };
  const gNow = group(linesIn(now));
  const gBefore = group(linesIn(before));
  const out: ItemMove[] = [];
  for (const [key, lines] of gNow) {
    const prev = gBefore.get(key) ?? [];
    const amtNow = lines.reduce((s, l) => s + Number(l.amount), 0);
    const amtBefore = prev.reduce((s, l) => s + Number(l.amount), 0);
    const rise = amtNow - amtBefore;
    if (rise < ITEM_MIN_RISE) continue;
    out.push({ name: lines[lines.length - 1].name, now: round2(amtNow), before: round2(amtBefore), rise: Math.round(rise), ...split(lines, prev) });
  }
  return out.sort((a, b) => b.rise - a.rise).slice(0, 2);
}

// Price vs quantity, only when every line of the item, both periods, has a
// quantity in one shared unit. The two parts add up to the whole rise.
function split(now: AItem[], before: AItem[]): { fromPrice: number | null; fromQuantity: number | null } {
  const none = { fromPrice: null, fromQuantity: null };
  if (!before.length) return none;
  const q = (ls: AItem[]) => ls.map((l) => parseQuantity(l.quantity));
  const qNow = q(now);
  const qBefore = q(before);
  const all = [...qNow, ...qBefore];
  if (all.some((x) => x == null) || new Set(all.map((x) => x!.unit)).size !== 1) return none;
  const sum = (xs: ({ value: number } | null)[]) => xs.reduce((s, x) => s + x!.value, 0);
  const qtyNow = sum(qNow);
  const qtyBefore = sum(qBefore);
  if (qtyNow <= 0 || qtyBefore <= 0) return none;
  const amtNow = now.reduce((s, l) => s + Number(l.amount), 0);
  const amtBefore = before.reduce((s, l) => s + Number(l.amount), 0);
  const pNow = amtNow / qtyNow;
  const pBefore = amtBefore / qtyBefore;
  const fromPrice = Math.round((pNow - pBefore) * qtyNow);
  const fromQuantity = Math.round(amtNow - amtBefore) - fromPrice; // exact remainder: parts sum to the rise
  return { fromPrice, fromQuantity };
}

// ---------- card 3: paid more than usual ----------

export const OVERPAID_MIN_TOTAL = 100;

export type Overpaid = {
  total: number; // rupees more than usual this month, across items
  items: number; // how many lines
  top: { name: string; shop: string | null; paid: number; usual: number; per: string; extra: number; usualShop: string | null };
};

export function overpaid(input: AnalysisInput): Overpaid | null {
  const m = monthOf(input.today);
  type L = Purchase & { key: string; name: string; receiptId: string; date: string; createdAt: string };
  const lines: L[] = [...input.receipts, ...(input.history ?? [])].flatMap((r) =>
    r.items
      .filter((i) => i.key && i.amount != null)
      .map((i) => ({ key: i.key!, name: i.name, amount: Number(i.amount), quantity: i.quantity, shop: r.merchant, receiptId: r.id, date: r.date, createdAt: r.createdAt })),
  );
  const before = (a: L, b: L) => a.date < b.date || (a.date === b.date && a.createdAt < b.createdAt);
  let total = 0;
  let count = 0;
  let top: Overpaid["top"] | null = null;
  for (const line of lines) {
    if (line.date < m.start || line.date > input.today) continue;
    const history = lines.filter((h) => h.key === line.key && h.receiptId !== line.receiptId && before(h, line));
    const flag = priceFlag(line, history);
    if (!flag) continue;
    total += flag.extra;
    count++;
    if (!top || flag.extra > top.extra) top = { name: line.name, shop: line.shop, paid: flag.paid, usual: flag.usual, per: flag.per, extra: flag.extra, usualShop: flag.usualShop };
  }
  if (!top || total < OVERPAID_MIN_TOTAL) return null;
  return { total: Math.round(total), items: count, top };
}

// ---------- where it went ----------

export type Where = { key: CategoryKey; label: string; color: string; amount: number; lastSameDay: number };

export function whereItWent(input: AnalysisInput): Where[] {
  const m = monthOf(input.today);
  const now = input.receipts.filter((r) => r.date >= m.start && r.date <= input.today);
  const before = input.receipts.filter((r) => r.date >= m.prevStart && r.date <= m.prevSameDay);
  const beforeBy = new Map(spendByCategory(before.map(toSpend)).map((c) => [c.key as string, c.amount]));
  return spendByCategory(now.map(toSpend)).map((c) => ({ ...c, lastSameDay: round2(beforeBy.get(c.key) ?? 0) }));
}

// ---------- everything, and the one thing to say ----------

export type Driver =
  | { kind: "runs_out"; amount: number }
  | { kind: "over_budget"; amount: number }
  | { kind: "cap"; amount: number; cap: CapStatus }
  | { kind: "overpaid"; amount: number }
  | { kind: "moved"; amount: number };

export type Findings = {
  month: ReturnType<typeof monthOf>;
  pace: Pace;
  caps: CapStatus[];
  moved: Moved | null;
  overpaid: Overpaid | null;
  where: Where[];
  counts: {
    bills: number;
    scanned: number;
    withoutItems: number;
    lastMonth: number; // last month's day-to-day entries ("what moved" needs MOVED_MIN_LAST_ENTRIES)
    repeatItems: number; // items bought 3+ times, so price checks have something to go on
  };
  driver: Driver | null; // the biggest thing worth a note; null on a good month
};

export function analyse(input: AnalysisInput): Findings {
  const m = monthOf(input.today);
  const p = pace(input);
  const c = caps(input);
  const mv = moved(input);
  const op = overpaid(input);
  const thisMonth = input.receipts.filter((r) => r.date >= m.start && r.date <= input.today);

  // The note is about one finding. Budget trouble comes first: it is what the
  // month is about, and its note already names the category that moved most.
  // Otherwise, the finding with the most rupees at stake.
  const candidates: Driver[] = [];
  for (const cap of c) {
    if (cap.state === "over") candidates.push({ kind: "cap", amount: Math.round(cap.spent - cap.cap), cap });
    else if (cap.state === "pace_over") candidates.push({ kind: "cap", amount: Math.round(cap.spent - cap.evenToday), cap });
  }
  if (op) candidates.push({ kind: "overpaid", amount: op.total });
  if (mv) candidates.push({ kind: "moved", amount: mv.rise });
  const budgetTrouble: Driver | null =
    p.state === "over" && p.projectedShort
      ? { kind: "over_budget", amount: p.projectedShort }
      : p.state === "runs_out" && p.projectedShort
        ? { kind: "runs_out", amount: p.projectedShort }
        : null;
  const driver = budgetTrouble ?? candidates.sort((a, b) => b.amount - a.amount)[0] ?? null;

  return {
    month: m,
    pace: p,
    caps: c,
    moved: mv,
    overpaid: op,
    where: whereItWent(input),
    counts: {
      bills: thisMonth.length,
      scanned: thisMonth.filter((r) => r.source === "photo").length,
      withoutItems: thisMonth.filter((r) => r.items.length === 0).length,
      lastMonth: input.receipts.filter((r) => r.date >= m.prevStart && r.date < m.start && flexible(r)).length,
      repeatItems: repeatItems([...input.receipts, ...(input.history ?? [])]),
    },
    driver,
  };
}

function repeatItems(rs: AReceipt[]) {
  const counts = new Map<string, number>();
  for (const r of rs) for (const i of r.items) if (i.key && i.amount != null) counts.set(i.key, (counts.get(i.key) ?? 0) + 1);
  return [...counts.values()].filter((c) => c >= 3).length;
}

// ---------- the note ----------
//
// 105B words one short note about `driver`. It is handed the lines below and
// nothing else; any number in its reply must appear in them, or the plain
// sentence from plainNote() is shown instead. On a month with nothing to flag
// there is no model call at all: quietNote() gives one calm line.

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const ordinal = (d: number) => `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;

export function noteFacts(f: Findings): string[] {
  const d = f.driver;
  if (!d) return [];
  const lines: string[] = [];
  const p = f.pace;
  if (d.kind === "over_budget") {
    lines.push(`you have already spent ${inr(p.projectedShort!)} more than you can spend this month`);
    if (f.moved) lines.push(movedLine(f.moved, f));
  } else if (d.kind === "runs_out") {
    lines.push(`at the pace of your day-to-day spending so far, the money left runs out around the ${ordinal(p.runOutDay!)}`);
    lines.push(`by the end of the month you would be about ${inr(p.projectedShort!)} short`);
    if (p.goalAtRisk) lines.push(p.goalAtRisk >= p.projectedShort! ? "all of that would come out of this month's goal saving" : `${inr(p.goalAtRisk)} of that would come out of this month's goal saving`);
    if (f.moved) lines.push(movedLine(f.moved, f));
  } else if (d.kind === "cap") {
    const c = d.cap;
    if (c.state === "over") lines.push(`${c.categoryLabel}: ${inr(c.spent)} spent, past the ${inr(c.cap)} limit you set for the month`);
    else lines.push(`${c.categoryLabel}: ${inr(c.spent)} spent so far against the ${inr(c.cap)} limit you set; at this pace you pass it around the ${ordinal(c.passDay!)}`);
    if (f.moved && f.moved.category === c.category && f.moved.items[0]) lines.push(itemLine(f.moved.items[0]));
  } else if (d.kind === "overpaid") {
    const o = f.overpaid!;
    lines.push(`this month you paid ${inr(o.total)} more than your usual prices, across ${o.items} item${o.items === 1 ? "" : "s"}`);
    const t = o.top;
    lines.push(
      `the biggest: ${t.name}${t.shop ? ` at ${t.shop}` : ""}, ${inr(t.paid)}${t.per} against your usual ${inr(t.usual)}${t.per}` +
        (t.usualShop ? ` at ${t.usualShop}` : ""),
    );
  } else if (d.kind === "moved") {
    lines.push(movedLine(f.moved!, f));
    for (const it of f.moved!.items) lines.push(itemLine(it));
  }
  return lines;
}

function movedLine(m: Moved, f: Findings) {
  // Month names, not "last month": a translation turned that into "last year".
  return `${m.categoryLabel}: ${inr(m.now)} so far in ${monthName(f.month.start)}, against ${inr(m.before)} in ${monthName(f.month.prevStart)} up to the same date`;
}
function itemLine(it: ItemMove) {
  let s = `${it.name}: ${inr(it.now)} against ${inr(it.before)}`;
  if (it.fromPrice != null && it.fromQuantity != null) {
    if (it.fromQuantity > 0 && it.fromPrice <= 0) s += ", because you bought more of it";
    else if (it.fromPrice > 0 && it.fromQuantity <= 0) s += ", because it cost more each time";
  }
  return s;
}

// Every number the note may mention: exactly those in its facts.
export function noteNumbers(lines: string[]): Set<number> {
  const out = new Set<number>();
  for (const m of lines.join(" ").replace(/,/g, "").match(/\d+(?:\.\d+)?/g) ?? []) {
    out.add(Number(m));
    out.add(Math.round(Number(m)));
  }
  return out;
}

export function plainNote(f: Findings): string {
  const d = f.driver;
  if (!d) return quietNote(f);
  const p = f.pace;
  const why = f.moved ? ` ${f.moved.categoryLabel} is up the most: ${inr(f.moved.now)} against ${inr(f.moved.before)} by this day last month.` : "";
  switch (d.kind) {
    case "over_budget":
      return `You've spent ${inr(p.projectedShort!)} more than you can this month.${why}`;
    case "runs_out":
      return `At this pace your money runs out around the ${ordinal(p.runOutDay!)}, about ${inr(p.projectedShort!)} short of the month.${
        p.goalAtRisk ? (p.goalAtRisk >= p.projectedShort! ? " All of it would come out of your goal saving." : ` ${inr(p.goalAtRisk)} of that would come out of your goal saving.`) : ""
      }${why}`;
    case "cap": {
      const c = d.cap;
      return c.state === "over"
        ? `${c.categoryLabel} is past your ${inr(c.cap)} limit: ${inr(c.spent)} spent.`
        : `${c.categoryLabel} is at ${inr(c.spent)} of your ${inr(c.cap)} limit, and at this pace passes it around the ${ordinal(c.passDay!)}.`;
    }
    case "overpaid": {
      const o = f.overpaid!;
      const t = o.top;
      return `You paid ${inr(o.total)} more than your usual prices this month. The biggest was ${t.name}: ${inr(t.paid)}${t.per} against your usual ${inr(t.usual)}${t.per}${t.usualShop ? ` at ${t.usualShop}` : ""}.`;
    }
    case "moved": {
      const m = f.moved!;
      const top = m.items[0];
      return `${m.categoryLabel} is up: ${inr(m.now)} against ${inr(m.before)} by this day last month.${top ? ` Mostly ${top.name}.` : ""}`;
    }
  }
}

// One calm line for a month with nothing to flag. Never criticism.
export function quietNote(f: Findings): string {
  const p = f.pace;
  if (p.state === "no_budget") return "Set this month's budget on Home to see your pace.";
  if (p.state === "early") return p.entries === 0 ? "Nothing logged this month yet." : "Too early in the month to read a pace. Keep logging.";
  return "On track: at this pace the month ends with money left, and nothing stands out.";
}
