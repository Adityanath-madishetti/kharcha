// What Kharcha knows about you (the knowledge layer): commitments, goals,
// spending caps and free-text context. Pure, so the money rules are unit-tested.
//
// Sarvam 105B only *proposes* cards from what the user wrote; cleanCard() keeps
// what is well-formed, the user confirms every card, and all the maths below is
// plain arithmetic over confirmed rows. No figure here comes from the model.

import { isCategory, type CategoryKey } from "@/lib/categories";
import { monthBounds, todayIST } from "@/lib/dates";

export const KINDS = ["commitment", "goal", "target", "context"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  commitment: "Payment",
  goal: "Goal",
  target: "Spending cap",
  context: "Keep in mind",
};

export const MAX_TEXT = 500;
export const MAX_CARDS = 4;
const MAX_LABEL = 60;
const MAX_AMOUNT = 1e9;

// One proposed or edited fact, before it is saved.
export type Card = {
  kind: Kind;
  label: string;
  amount: number | null;
  due_day: number | null; // monthly payment: day of the month (null = any day)
  date: string | null; // goal deadline, or the date of a one-off payment
  category: CategoryKey | null;
  unsure: string | null; // what the reader wasn't sure about; shown, never saved
};

// A saved row, as read from the knowledge table.
export type KnowledgeRow = {
  id: string;
  kind: Kind;
  label: string | null;
  raw_text: string;
  amount: number | null;
  due_day: number | null;
  target_date: string | null;
  category: string | null;
  paid_month: string | null;
  created_at: string;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !ISO.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

function money(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v.replace(/[,₹\s]/g, "")) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || n > MAX_AMOUNT) return null;
  return Math.round(n * 100) / 100;
}

function day(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 31 ? n : null;
}

const DEFAULT_LABEL: Record<Kind, string> = {
  commitment: "Payment",
  goal: "Savings goal",
  target: "Spending cap",
  context: "Note",
};

// Keeps only well-formed fields of a card, whoever produced it (the model or
// the browser), and blanks fields that don't belong to its kind.
export function cleanCard(raw: unknown): Card | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!KINDS.includes(r.kind as Kind)) return null;
  const kind = r.kind as Kind;
  const card: Card = {
    kind,
    label: text(r.label, MAX_LABEL) || DEFAULT_LABEL[kind],
    amount: money(r.amount),
    due_day: day(r.due_day),
    date: isIsoDate(r.date) ? r.date : null,
    category: isCategory(r.category) ? r.category : null,
    unsure: text(r.unsure, 200) || null,
  };
  if (kind === "context") Object.assign(card, { amount: null, due_day: null, date: null, category: null });
  if (kind === "goal") Object.assign(card, { due_day: null, category: null });
  if (kind === "target") Object.assign(card, { due_day: null, date: null });
  if (kind === "commitment" && card.date) card.due_day = null; // one-off: the date wins
  return card;
}

// Why a card can't be saved yet, in words for the user; null when it can.
export function cardProblem(c: Card, today = todayIST()): string | null {
  if (c.kind === "commitment" && c.amount == null) return "Add how much this payment is.";
  if (c.kind === "commitment" && c.date && c.date < monthBounds(today).start) return "That date has passed. Pick a date from this month on.";
  if (c.kind === "goal" && c.amount == null) return "Add how much you want to save.";
  if (c.kind === "goal" && c.date && c.date < today) return "Pick a goal date that hasn't passed.";
  if (c.kind === "target" && c.amount == null) return "Add the most you want to spend a month.";
  if (c.kind === "target" && !c.category) return "Pick which category this cap is for.";
  if (c.kind === "context" && !c.label.trim()) return "Write what Kharcha should keep in mind.";
  return null;
}

// ── Reading the model's reply ──────────────────────────────────────────────

// The first {...} in the reply, ignoring code fences or stray text around it.
export function jsonObject(content: string): Record<string, unknown> | null {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const v = JSON.parse(content.slice(start, end + 1));
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

// "By March" can come back as a March that has already gone. A date before
// this month is moved on a year at a time until it isn't. Dates earlier this
// month are left alone (a payment can be overdue). The user sees and can
// change the date on the card before anything is saved.
export function rollForward(date: string | null, today: string): string | null {
  if (!date) return date;
  const monthStart = `${today.slice(0, 7)}-01`;
  let d = date;
  for (let i = 0; i < 3 && d < monthStart; i++) {
    const y = Number(d.slice(0, 4)) + 1;
    d = d.slice(5) === "02-29" ? `${y}-02-28` : `${y}${d.slice(4)}`;
  }
  return d < monthStart ? null : d;
}

// ── Month maths ───────────────────────────────────────────────────────────────

const monthIndex = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
const monthStartOf = (iso: string) => `${iso.slice(0, 7)}-01`;
const round2 = (n: number) => Math.round(n * 100) / 100;

function dayInMonth(monthStart: string, d: number) {
  const { daysInMonth } = monthBounds(monthStart);
  return `${monthStart.slice(0, 8)}${String(Math.min(d, daysInMonth)).padStart(2, "0")}`;
}

function nextMonthStart(monthStart: string) {
  return monthBounds(monthStart).next;
}

export type CommitmentStatus = {
  id: string;
  label: string;
  amount: number;
  category: string | null;
  monthly: boolean;
  counts: boolean; // still to pay this month: comes off "left to spend"
  paid: boolean; // marked paid this month
  dueDate: string | null; // this month's due date, when known
  overdue: boolean; // due date passed and not marked paid
  nextDate: string | null; // when it next falls, if not this month
};

// Where a payment stands this month.
// - Monthly: counts every month until marked paid. In the month it was added,
//   a due day that had already gone by is taken as handled before Kharcha
//   knew about it, so it starts counting next month.
// - One-off: counts only in the month of its date, until marked paid.
export function commitmentStatus(row: KnowledgeRow, today = todayIST()): CommitmentStatus | null {
  if (row.kind !== "commitment" || row.amount == null || Number(row.amount) <= 0) return null;
  const cur = monthBounds(today).start;
  const base = { id: row.id, label: row.label || "Payment", amount: Number(row.amount), category: row.category };
  const paid = row.paid_month === cur;

  if (row.target_date) {
    const inMonth = monthStartOf(row.target_date) === cur;
    return {
      ...base,
      monthly: false,
      counts: inMonth && !paid,
      paid: inMonth && paid,
      dueDate: inMonth ? row.target_date : null,
      overdue: inMonth && !paid && row.target_date < today,
      nextDate: !inMonth && row.target_date > today ? row.target_date : null,
    };
  }

  const added = todayIST(new Date(row.created_at));
  const dueDate = row.due_day ? dayInMonth(cur, row.due_day) : null;
  const startsNextMonth = monthStartOf(added) === cur && row.due_day != null && row.due_day < Number(added.slice(8, 10));
  if (startsNextMonth) {
    return { ...base, monthly: true, counts: false, paid: false, dueDate: null, overdue: false, nextDate: dayInMonth(nextMonthStart(cur), row.due_day!) };
  }
  return {
    ...base,
    monthly: true,
    counts: !paid,
    paid,
    dueDate,
    overdue: !paid && dueDate != null && dueDate < today,
    nextDate: paid && row.due_day ? dayInMonth(nextMonthStart(cur), row.due_day) : null,
  };
}

export type GoalPlan = {
  id: string;
  label: string;
  amount: number;
  date: string | null;
  months: number | null; // months from the month it was added to the goal month, both included
  perMonth: number | null; // set aside each month; null without a date
  counts: boolean; // comes off "left to spend" this month
};

// D27: goals show a monthly set-aside, not a saved balance. The amount is
// spread evenly over the months from when the goal was added to the goal month,
// so the figure stays put from month to month. After the goal month: nothing.
export function goalPlan(row: KnowledgeRow, today = todayIST()): GoalPlan | null {
  if (row.kind !== "goal" || row.amount == null || Number(row.amount) <= 0) return null;
  const amount = Number(row.amount);
  const base = { id: row.id, label: row.label || "Savings goal", amount, date: row.target_date };
  if (!row.target_date) return { ...base, months: null, perMonth: null, counts: false };
  const start = monthIndex(todayIST(new Date(row.created_at)));
  const end = monthIndex(row.target_date);
  const months = Math.max(1, end - start + 1);
  const perMonth = Math.ceil(amount / months);
  const cur = monthIndex(today);
  return { ...base, months, perMonth, counts: cur >= start && cur <= end };
}

// What a new goal would mean per month, for the confirm card's preview.
export function previewPerMonth(amount: number | null, date: string | null, today = todayIST()) {
  if (amount == null || !date || date < today) return null;
  const months = Math.max(1, monthIndex(date) - monthIndex(today) + 1);
  return { months, perMonth: Math.ceil(amount / months) };
}

export type KnowledgeSummary = {
  commitments: CommitmentStatus[];
  goals: GoalPlan[];
  committed: number; // still to pay this month
  setAside: number; // goal set-asides this month
};

export function summarize(rows: KnowledgeRow[], today = todayIST()): KnowledgeSummary {
  const commitments = rows
    .map((r) => commitmentStatus(r, today))
    .filter((c): c is CommitmentStatus => c != null)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const goals = rows.map((r) => goalPlan(r, today)).filter((g): g is GoalPlan => g != null);
  return {
    commitments,
    goals,
    committed: round2(commitments.filter((c) => c.counts).reduce((s, c) => s + c.amount, 0)),
    setAside: round2(goals.filter((g) => g.counts).reduce((s, g) => s + (g.perMonth ?? 0), 0)),
  };
}

// Still-to-pay first (by due date, undated last), then paid, then later months.
function sortKey(c: CommitmentStatus) {
  const group = c.counts ? "0" : c.paid ? "1" : "2";
  return `${group}${c.dueDate ?? c.nextDate ?? "9999-99-99"}${c.label}`;
}
