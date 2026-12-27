// "Can I afford this?" — everything except the wording. Pure, so it is
// unit-tested. The amount comes out of the question by pattern, the verdict
// and every figure by arithmetic; Sarvam 105B only writes sentences around
// them, and checkAnswer() refuses a reply carrying any number not given here.

import type { CommitmentStatus, GoalPlan } from "./knowledge";

export const MAX_QUESTION = 300;

// ---------- the amount in the question ----------

const INDIC_DIGITS = /[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g;

// Indic digits → ASCII. Every block's zero sits at U+xx66 or U+xxE6, so the
// low four bits minus 6 give the digit.
export function asciiDigits(s: string): string {
  return s.replace(INDIC_DIGITS, (d) => String((d.charCodeAt(0) & 0xf) - 6));
}

// Scale words that follow a figure ("3 thousand", "20 వేలు", "1.5 lakh").
// Latin words need a word end: "3k" yes, but not Hinglish "2000 ka" or "5 kg".
const MULTIPLIERS: [RegExp, number][] = [
  [/^(hundreds?\b|sau\b|వంద|सौ|நூறு|ನೂರು|നൂറ)/i, 100],
  [/^(k\b|thousands?\b|వేలు|వేల|వెయ్యి|हज़ार|हजार|hazaa?r\b|hajaa?r\b|ஆயிரம்|ಸಾವಿರ|ആയിരം)/i, 1000],
  [/^(lakhs?\b|lacs?\b|లక్ష|लाख|லட்சம்|ಲಕ್ಷ|ലക്ഷം)/i, 100000],
  [/^(crores?\b|కోటి|करोड़|करोड|கோடி|ಕೋಟಿ|കോടി)/i, 10000000],
];

const MONEY_BEFORE = /(₹|rs\.?|inr)\s*$/i;
const MONEY_AFTER = /^(rupees?\b|rs\b|₹|రూపాయ|रुपय|रुपए|रुपये|ரூபாய்|ರೂಪಾಯ|രൂപ)/i;

// The price being asked about. Questions name the thing to buy last ("I have
// ₹10,000 left, can I buy a ₹500 shirt?"), so: the last figure written as
// money (₹500, 500 rupees, 3k, 20 వేలు), else the last plain figure, skipping
// single digits when a bigger one is there ("1500 for 2 shirts" → 1500).
// Ordinals ("the 5th", "5వ తేదీ") and figures over ₹10 crore are ignored.
// Null when there's no figure.
export function askAmount(question: string): number | null {
  const s = asciiDigits(question);
  const re = /(\d[\d,]*(?:\.\d+)?)/g;
  let lastMoney: number | null = null;
  let last: number | null = null;
  let lastBig: number | null = null; // last plain figure of 10 or more
  for (let m; (m = re.exec(s)); ) {
    const after = s.slice(m.index + m[0].length);
    if (/^(st|nd|rd|th)\b/i.test(after) || /^వ/.test(after)) continue;
    let n = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(n)) continue;
    const rest = after.replace(/^\s+/, "");
    let money = MONEY_BEFORE.test(s.slice(0, m.index)) || MONEY_AFTER.test(rest);
    for (const [word, mult] of MULTIPLIERS) {
      if (word.test(rest)) {
        n *= mult;
        money = true;
      }
    }
    if (n <= 0 || n > 1e8) continue;
    last = n;
    if (n >= 10) lastBig = n;
    if (money) lastMoney = n;
  }
  const n = lastMoney ?? lastBig ?? last;
  return n == null ? null : Math.round(n * 100) / 100;
}

// ---------- the language to answer in ----------

export const ANSWER_LANGUAGES = ["en-IN", "te-IN", "hi-IN", "ta-IN", "kn-IN", "ml-IN", "bn-IN", "gu-IN", "mr-IN", "pa-IN", "od-IN"] as const;
export type AnswerLanguage = (typeof ANSWER_LANGUAGES)[number];

const SCRIPTS: [RegExp, AnswerLanguage][] = [
  [/[\u0C00-\u0C7F]/, "te-IN"],
  [/[\u0B80-\u0BFF]/, "ta-IN"],
  [/[\u0C80-\u0CFF]/, "kn-IN"],
  [/[\u0D00-\u0D7F]/, "ml-IN"],
  [/[\u0980-\u09FF]/, "bn-IN"],
  [/[\u0A80-\u0AFF]/, "gu-IN"],
  [/[\u0A00-\u0A7F]/, "pa-IN"],
  [/[\u0B00-\u0B7F]/, "od-IN"],
  [/[\u0900-\u097F]/, "hi-IN"], // Devanagari: Hindi, unless Saaras said Marathi
];

// Answer in the language the question came in: what Saaras detected for a
// spoken question, else the script of a typed one, else English.
export function answerLanguage(question: string, spoken?: string | null): AnswerLanguage {
  if (spoken && (ANSWER_LANGUAGES as readonly string[]).includes(spoken)) return spoken as AnswerLanguage;
  for (const [re, lang] of SCRIPTS) if (re.test(question)) return lang;
  return "en-IN";
}

export const LANGUAGE_LABEL: Record<AnswerLanguage, string> = {
  "en-IN": "English", "te-IN": "Telugu", "hi-IN": "Hindi", "ta-IN": "Tamil", "kn-IN": "Kannada", "ml-IN": "Malayalam",
  "bn-IN": "Bengali", "gu-IN": "Gujarati", "mr-IN": "Marathi", "pa-IN": "Punjabi", "od-IN": "Odia",
};

// ---------- the facts and the verdict ----------

export type Verdict = "fine" | "tight" | "over" | "no_budget";

export type AskFacts = {
  verdict: Verdict;
  amount: number;
  left: number | null; // left to spend now (after payments still due and goal set-asides)
  leftAfter: number | null; // left after this purchase
  short: number | null; // how far over, when leftAfter < 0
  perDay: number | null; // safe daily spend now
  perDayAfter: number | null; // safe daily spend after
  daysLeft: number;
  upcoming: { label: string; amount: number; date: string | null }[]; // still to pay this month
  goals: { label: string; perMonth: number }[]; // set aside this month
  notes: string[]; // "keep in mind" cards
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// tight: affordable, but the daily allowance for the rest of the month drops
// below half of what it is now.
export function askFacts(input: {
  amount: number;
  budget: number | null;
  spent: number;
  committed: number;
  setAside: number;
  daysLeft: number;
  commitments: CommitmentStatus[];
  goals: GoalPlan[];
  notes: string[];
}): AskFacts {
  const { amount, budget, daysLeft } = input;
  const upcoming = input.commitments.filter((c) => c.counts).map((c) => ({ label: c.label, amount: c.amount, date: c.dueDate }));
  const goals = input.goals.filter((g) => g.counts && g.perMonth).map((g) => ({ label: g.label, perMonth: g.perMonth! }));
  const notes = input.notes.filter(Boolean).slice(0, 5);
  if (budget == null) {
    return { verdict: "no_budget", amount, left: null, leftAfter: null, short: null, perDay: null, perDayAfter: null, daysLeft, upcoming, goals, notes };
  }
  const left = round2(budget - input.spent - input.committed - input.setAside);
  const leftAfter = round2(left - amount);
  const perDay = left > 0 && daysLeft > 0 ? Math.floor(left / daysLeft) : null;
  const perDayAfter = leftAfter > 0 && daysLeft > 0 ? Math.floor(leftAfter / daysLeft) : null;
  const verdict: Verdict =
    leftAfter < 0 ? "over" : perDay != null && (perDayAfter ?? 0) < perDay / 2 ? "tight" : "fine";
  return { verdict, amount, left, leftAfter, short: leftAfter < 0 ? round2(-leftAfter) : null, perDay, perDayAfter, daysLeft, upcoming, goals, notes };
}

// ---------- keeping 105B honest ----------

// Every number the answer may mention.
export function allowedNumbers(f: AskFacts): Set<number> {
  const out = new Set<number>();
  const add = (n: number | null | undefined) => {
    if (n == null || !Number.isFinite(n)) return;
    out.add(round2(Math.abs(n)));
    out.add(Math.round(Math.abs(n)));
  };
  [f.amount, f.left, f.leftAfter, f.short, f.perDay, f.perDayAfter, f.daysLeft].forEach(add);
  for (const u of f.upcoming) {
    add(u.amount);
    if (u.date) add(Number(u.date.slice(8, 10)));
  }
  for (const g of f.goals) add(g.perMonth);
  for (const n of f.notes) for (const m of asciiDigits(n).match(/\d[\d,]*(?:\.\d+)?/g) ?? []) add(Number(m.replace(/,/g, "")));
  return out;
}

// Numbers written in a piece of text ("₹3,000", "8000", "5వ" → 3000, 8000, 5).
export function numbersIn(text: string): number[] {
  return (asciiDigits(text).match(/\d[\d,]*(?:\.\d+)?/g) ?? [])
    .map((m) => Number(m.replace(/,/g, "").replace(/\.$/, "")))
    .filter((n) => Number.isFinite(n));
}

// The reply is usable only if every number in it was handed over.
export function checkAnswer(text: string, f: AskFacts): boolean {
  const allowed = allowedNumbers(f);
  return numbersIn(text).every((n) => allowed.has(round2(n)) || allowed.has(Math.round(n)));
}

// ---------- the fallback, when 105B fails or invents ----------

const inr = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function plainAnswer(f: AskFacts): string {
  if (f.verdict === "no_budget") return "Set this month's budget on Home first, and Kharcha can answer that.";
  const due = f.upcoming[0];
  const dueBit = due ? ` ${due.label} (${inr(due.amount)}) is already taken out.` : "";
  if (f.verdict === "over") {
    return `Not this month. You have ${inr(f.left!)} left to spend, so ${inr(f.amount)} would leave you ${inr(f.short!)} short.${dueBit}`;
  }
  if (f.verdict === "tight") {
    return `You can, but it's tight. It leaves ${inr(f.leftAfter!)}, about ${inr(f.perDayAfter ?? 0)} a day for the ${f.daysLeft} days left.${dueBit}`;
  }
  return `Yes. After ${inr(f.amount)} you'd still have ${inr(f.leftAfter!)}${f.perDayAfter != null ? `, about ${inr(f.perDayAfter)} a day for the ${f.daysLeft} days left` : ""}.${dueBit}`;
}
