// Dates in India time. The server runs in UTC, so "today" and "this month"
// must be worked out for Asia/Kolkata or a bill saved at 1am lands in the
// wrong day.

const IST = "Asia/Kolkata";

export function todayIST(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(now); // YYYY-MM-DD
}

export function monthBounds(today = todayIST()) {
  const [y, m] = today.split("-").map(Number);
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const day = Number(today.slice(8, 10));
  return { start, next, daysInMonth, day, daysLeft: daysInMonth - day + 1 };
}

// The day a bill counts on: the date printed on it, else the day it was saved.
export function effectiveDate(receiptDate: string | null, createdAt: string) {
  return receiptDate ?? todayIST(new Date(createdAt));
}

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...opts }).format(new Date(`${iso}T00:00:00Z`));

export const monthName = (iso: string) => fmt(iso, { month: "long" });
export const longDate = (iso: string) => fmt(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const shortDay = (iso: string, today = todayIST()) =>
  fmt(iso, iso.slice(0, 4) === today.slice(0, 4) ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });

export function relativeDay(iso: string, today = todayIST()) {
  const diff = Math.round((Date.parse(today) - Date.parse(iso)) / 86_400_000);
  if (diff === 0) return "today";
  if (diff === 1) return "yesterday";
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return fmt(iso, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}
