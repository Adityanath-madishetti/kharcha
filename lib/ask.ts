// "Can I afford this?" — everything except the wording. Pure, so it is
// unit-tested. The amount comes out of the question by pattern, the verdict
// and every figure by arithmetic; Sarvam 105B only writes sentences around
// them, and checkAnswer() refuses a reply carrying any number not given here.

import type { CommitmentStatus, GoalPlan } from "./knowledge";
import { categoryLabel, type CategoryKey } from "./categories";
import type { Habit } from "./habits";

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

// Words after a figure that make it a count, not money: "for 4 days", "3 times".
const COUNT_UNIT = /^\s*(days?\b|weeks?\b|months?\b|times\b|రోజు|రోజుల|వారా|సార్లు|दिन|हफ़्त|हफ्त|बार\b)/i;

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
    if (COUNT_UNIT.test(after)) continue; // "4 days", "3 times": a count, not a price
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

// ---------- how many times ("₹120 a day for 4 days") ----------

const PER_DAY = /(\ba day\b|\bper day\b|\beach day\b|\bevery day\b|\bdaily\b|\/day\b|రోజుకు|రోజూ|ప్రతి\s?రోజు|रोज़|रोज\b|रोजाना|हर दिन|प्रतिदिन)/i;
const COUNT_WORDS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30,
  రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, ఆరు: 6, ఏడు: 7, ఎనిమిది: 8, తొమ్మిది: 9, పది: 10, పదిహేను: 15,
  दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, पंद्रह: 15,
};
const DAYS_COUNT = new RegExp(`(\\d+|${Object.keys(COUNT_WORDS).join("|")})\\s*(days?\\b|రోజులు|రోజుల|రోజు|दिन)`, "i");
const A_WEEK = /(\ba week\b|\bone week\b|\b1 week\b|\bthis week\b|ఒక వారం|ఈ వారం|एक हफ़्ते|एक हफ्ते|इस हफ़्ते|इस हफ्ते)/i;

export const MAX_TIMES = 31;

// A price paid every day for a number of days. Pure pattern reading of what
// the user wrote, never a guess: "a day" with a count of days gives that
// count; "a day" alone gives daily (the card then offers the rest of the
// month as a choice, it doesn't assume it).
export function askTimes(question: string): { times: number; quote: string } | { daily: true } | null {
  const s = asciiDigits(question);
  if (!PER_DAY.test(s)) return null;
  const m = s.match(DAYS_COUNT);
  if (m) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : COUNT_WORDS[m[1].toLowerCase()];
    if (n >= 2 && n <= MAX_TIMES) return { times: n, quote: m[0] };
    if (n === 1) return null;
  }
  const w = s.match(A_WEEK);
  if (w) return { times: 7, quote: w[0] };
  return { daily: true };
}

// ---------- which category the purchase falls in ----------

// A fallback for when Sarvam's reading gives no category. First match wins.
const CATEGORY_WORDS: [CategoryKey, RegExp][] = [
  ["dining", /(\b(swiggy|zomato|biryani|restaurant|hotel|lunch|dinner|breakfast|tiffin|food|pizza|burger|dosa|idli|chai|coffee|eat(ing)? out|order(ing)? in|takeaway|cafe)\b|స్విగ్గీ|జొమాటో|బిర్యానీ|హోటల్|భోజనం|టిఫిన్|టీ|కాఫీ|स्विगी|ज़ोमैटो|जोमैटो|बिरयानी|होटल|खाना|नाश्ता|चाय)/i],
  ["vegetables", /(\b(vegetables?|veggies|tomato(es)?|onions?|fruits?|bananas?|sabzi)\b|కూరగాయ|టమాటా|ఉల్లి|పండ్లు|सब्ज़ी|सब्जी|टमाटर|प्याज|फल)/i],
  ["groceries", /(\b(groceries|grocery|kirana|rice|dal|atta|oil|milk|sugar|blinkit|zepto|bigbasket|dmart)\b|కిరాణా|బియ్యం|పప్పు|నూనె|పాలు|किराना|चावल|दाल|आटा|दूध)/i],
  ["transport", /(\b(auto|cab|uber|ola|rapido|bus|metro|train|flight|taxi)\b|ఆటో|క్యాబ్|బస్|ఆటో|ऑटो|कैब|बस|मेट्रो|ट्रेन)/i],
  ["fuel", /(\b(petrol|diesel|fuel|cng)\b|పెట్రోల్|డీజిల్|पेट्रोल|डीज़ल)/i],
  ["entertainment", /(\b(movie|film|cinema|netflix|prime|hotstar|concert|game|show|tickets?)\b|సినిమా|ఫిల్మ్|फ़िल्म|फिल्म|सिनेमा)/i],
  ["health", /(\b(medicines?|doctor|hospital|tablets?|pharmacy|clinic)\b|మందులు|డాక్టర్|दवा|डॉक्टर)/i],
  ["education", /(\b(books?|course|fees|class|tuition|exam)\b|పుస్తకాలు|ఫీజు|किताब|फीस)/i],
  ["shopping", /(\b(shirt|shoes|headphones|earphones|phone|laptop|watch|clothes|dress|jeans|bag|saree|kurta|amazon|flipkart|myntra|gift)\b|షూస్|ఫోన్|బట్టలు|చీర|ల్యాప్‌టాప్|फ़ोन|फोन|जूते|कपड़े|साड़ी)/i],
];

export function guessCategory(question: string): CategoryKey | null {
  for (const [key, re] of CATEGORY_WORDS) if (re.test(question)) return key;
  return null;
}

// ---------- the facts and the verdict ----------

export type Verdict = "fine" | "tight" | "over" | "no_budget";

// The spending cap the purchase falls under, when the user set one.
export type CapFacts = {
  label: string; // the cap's name, e.g. "Eating out"
  category: string; // category key
  limit: number;
  spent: number; // spent in that category this month
  leftBefore: number; // limit − spent (negative when already over)
  leftAfter: number; // after this purchase
  over: number | null; // how far past the cap this purchase takes it, when it does
};

export type AskFacts = {
  verdict: Verdict;
  amount: number; // the total being asked about (unit × times)
  unit: number; // the price once
  times: number; // how many times it is paid (1 unless "a day for N days")
  category: string | null; // which category it falls in, if known
  cap: CapFacts | null;
  left: number | null; // left to spend now (after payments still due and goal set-asides)
  leftAfter: number | null; // left after this purchase
  short: number | null; // how far over, when leftAfter < 0
  perDay: number | null; // safe daily spend now
  perDayAfter: number | null; // safe daily spend after
  daysLeft: number;
  upcoming: { label: string; amount: number; date: string | null }[]; // still to pay this month
  goals: { label: string; perMonth: number }[]; // set aside this month
  notes: string[]; // "keep in mind" cards, with the user's own words
  habit?: Habit | null; // bought here clearly more often than usual (lib/habits.ts)
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// tight: affordable, but the daily allowance for the rest of the month drops
// below half of what it is now.
export function askFacts(input: {
  amount: number; // the price once
  times?: number;
  category?: string | null;
  caps?: { label: string | null; category: string | null; amount: number | null }[];
  spentBy?: Map<string, number>;
  budget: number | null;
  spent: number;
  committed: number;
  setAside: number;
  daysLeft: number;
  commitments: CommitmentStatus[];
  goals: GoalPlan[];
  notes: string[];
}): AskFacts {
  const { budget, daysLeft } = input;
  const times = Math.max(1, Math.min(MAX_TIMES, Math.round(input.times ?? 1)));
  const unit = round2(input.amount);
  const amount = round2(unit * times);
  const category = input.category ?? null;
  const capRow = category ? input.caps?.find((c) => c.category === category && c.amount != null && c.amount > 0) : undefined;
  let cap: CapFacts | null = null;
  if (capRow) {
    const limit = Number(capRow.amount);
    const spent = round2(input.spentBy?.get(category!) ?? 0);
    const leftBefore = round2(limit - spent);
    const leftAfter = round2(leftBefore - amount);
    cap = { label: capRow.label || categoryLabel(category), category: category!, limit, spent, leftBefore, leftAfter, over: leftAfter < 0 ? round2(-leftAfter) : null };
  }
  const base = { amount, unit, times, category, cap };
  const upcoming = input.commitments.filter((c) => c.counts).map((c) => ({ label: c.label, amount: c.amount, date: c.dueDate }));
  const goals = input.goals.filter((g) => g.counts && g.perMonth).map((g) => ({ label: g.label, perMonth: g.perMonth! }));
  // A note about one kind of spending ("Swiggy once a week") only reaches an
  // answer about that kind; a general one ("wedding this month") reaches all.
  const notes = input.notes
    .filter(Boolean)
    .filter((n) => {
      const about = guessCategory(n);
      return about == null || about === (input.category ?? null);
    })
    .slice(0, 5);
  if (budget == null) {
    return { verdict: "no_budget", ...base, left: null, leftAfter: null, short: null, perDay: null, perDayAfter: null, daysLeft, upcoming, goals, notes };
  }
  const left = round2(budget - input.spent - input.committed - input.setAside);
  const leftAfter = round2(left - amount);
  const perDay = left > 0 && daysLeft > 0 ? Math.floor(left / daysLeft) : null;
  const perDayAfter = leftAfter > 0 && daysLeft > 0 ? Math.floor(leftAfter / daysLeft) : null;
  const verdict: Verdict =
    leftAfter < 0 ? "over" : perDay != null && (perDayAfter ?? 0) < perDay / 2 ? "tight" : "fine";
  return { verdict, ...base, left, leftAfter, short: leftAfter < 0 ? round2(-leftAfter) : null, perDay, perDayAfter, daysLeft, upcoming, goals, notes };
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
  if (f.times > 1) [f.unit, f.times].forEach(add);
  if (f.cap) [f.cap.limit, f.cap.spent, f.cap.leftBefore, f.cap.leftAfter, f.cap.over].forEach(add);
  for (const u of f.upcoming) {
    add(u.amount);
    if (u.date) add(Number(u.date.slice(8, 10)));
  }
  for (const g of f.goals) add(g.perMonth);
  if (f.habit) [f.habit.nth, f.habit.usual, f.habit.weeks, 7].forEach(add);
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
// The longest run of opening sentences that passes `ok`, or null. When the
// model adds a last sentence with a figure it made up ("₹50 a day on chai"),
// the sentences before it are still a sound answer; the made-up one goes.
export function soundOpening(text: string, ok: (t: string) => boolean): string | null {
  if (ok(text)) return text;
  const parts = text.split(/(?<=[.!?।])\s+/u);
  for (let n = parts.length - 1; n >= 1; n--) {
    const t = parts.slice(0, n).join(" ").trim();
    if (t && ok(t)) return t;
  }
  return null;
}

// The longest opening run of sentences or lines that passes `ok`.
export function soundPrefix(text: string, ok: (t: string) => boolean): string | null {
  if (ok(text)) return text;
  const parts = text.split(/(?<=[.!?।])\s+|\n+/u).filter((s) => s.trim());
  for (let n = parts.length - 1; n >= 1; n--) {
    const t = parts.slice(0, n).join(" ").trim();
    if (ok(t)) return text.slice(0, text.indexOf(parts[n - 1]) + parts[n - 1].length).trim();
  }
  return null;
}

export function checkAnswer(text: string, f: AskFacts): boolean {
  const allowed = allowedNumbers(f);
  return numbersIn(text).every((n) => allowed.has(round2(n)) || allowed.has(Math.round(n)));
}

// With no notes handed over, any "you mentioned / you said" is the model
// treating the question as a note: refuse it (English, Telugu, Hindi).
const MENTIONED = /\byou (mentioned|said|told)\b|\byour note\b|చెప్పారు|చెప్పినట్లు|చెప్పిన|बताया था|बताया है|कहा था|आपने कहा/i;
export function inventsNote(text: string, f: AskFacts): boolean {
  return f.notes.length === 0 && MENTIONED.test(text);
}

// ---------- the fallback, when 105B fails or invents ----------

const inr = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

// Affordable overall, but past the cap the user set for that category.
export const capBroken = (f: AskFacts) => f.verdict !== "over" && f.verdict !== "no_budget" && f.cap?.over != null;

function capLine(f: AskFacts): string {
  const c = f.cap;
  if (!c) return "";
  if (c.over != null) {
    return c.leftBefore <= 0
      ? ` Your ${c.label} limit of ${inr(c.limit)} is already used up, and this adds ${inr(f.amount)} more.`
      : ` It would take your ${c.label} limit of ${inr(c.limit)} ${inr(c.over)} over.`;
  }
  return ` It stays inside your ${c.label} limit, with ${inr(c.leftAfter)} of it left.`;
}

export function plainAnswer(f: AskFacts): string {
  if (f.verdict === "no_budget") return "Set this month's budget on Home first, and Kharcha can answer that.";
  const what = f.times > 1 ? `${inr(f.unit)} × ${f.times} (${inr(f.amount)})` : inr(f.amount);
  if (capBroken(f)) {
    return `You can afford it, but it breaks a limit you set.${capLine(f)} After ${what} you'd have ${inr(f.leftAfter!)} left to spend for the month.`;
  }
  const due = f.upcoming[0];
  const dueBit = due ? ` ${due.label} (${inr(due.amount)}) is already taken out.` : "";
  if (f.verdict === "over") {
    return `Not this month. You have ${inr(f.left!)} left to spend, so ${what} would leave you ${inr(f.short!)} short.${dueBit}`;
  }
  if (f.verdict === "tight") {
    return `You can, but it's tight. ${f.times > 1 ? what : "It"} leaves ${inr(f.leftAfter!)}, about ${inr(f.perDayAfter ?? 0)} a day for the ${f.daysLeft} days left.${capLine(f)}${dueBit}`;
  }
  return `Yes. After ${what} you'd still have ${inr(f.leftAfter!)}${f.perDayAfter != null ? `, about ${inr(f.perDayAfter)} a day for the ${f.daysLeft} days left` : ""}.${capLine(f)}${dueBit}`;
}
