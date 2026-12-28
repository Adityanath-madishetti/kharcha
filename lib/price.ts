// Reading the price in an Ask question, trustably. Two readers:
//  - askAmount() in lib/ask.ts: patterns, predictable, but blind to wording
//    ("three thousand") and to meaning ("shoes for 2500 if I have 10000");
//  - Sarvam 105B (lib/sarvam/price.ts): understands wording, but can be wrong
//    or talked into a number.
// The model must quote the exact words it read the price from. Code then
// checks the quote really is in the question and really says that amount, so
// the model can only choose among figures the user wrote, never invent one
// (D34). Where the readers disagree, or the price came from words, the card
// says so and the price is one tap from being corrected. Pure: unit-tested.

import { askAmount, asciiDigits } from "./ask";
import { parseRupees } from "./budget";

export const MAX_PRICE = 1e8;

export type ModelReading = { amount: number | null; quote: string; category?: string | null; shop?: string | null };

// Same text both ways, so an honest quote always matches: Indic digits to
// ASCII, lower case, Unicode NFC, no zero-width joiners (common in Indic
// typing), no thousands commas, single spaces.
export function normalizeForMatch(s: string): string {
  return asciiDigits(s.normalize("NFC"))
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

// For a price written in words, the largest scale word fixes the range it must
// fall in: "మూడు వేలు" can be ₹3,000 but never ₹300 or ₹30,000,000.
const BANDS: [RegExp, number, number][] = [
  [/crores?\b|కోటి|करोड़|करोड|கோடி|ಕೋಟಿ|കോടി/i, 1e7, 1e8],
  [/lakhs?\b|lacs?\b|లక్ష|लाख|லட்சம்|ಲಕ್ಷ|ലക്ഷം/i, 1e5, 1e7 - 1],
  [/thousands?\b|వేల|వెయ్యి|हज़ार|हजार|hazaa?r\b|hajaa?r\b|ஆயிரம்|ಸಾವಿರ|ആയിരം/i, 1e3, 1e5 - 1],
  [/hundreds?\b|\bsau\b|వంద|सौ|நூறு|ನೂರು|നൂറ/i, 100, 999],
];

export type Checked = { amount: number; quote: string; words: boolean };

// The model's reading, accepted only if code can confirm it from the question.
export function checkReading(question: string, r: ModelReading | null): Checked | null {
  if (!r || r.amount == null) return null;
  const amount = Math.round(r.amount * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_PRICE) return null;
  const quote = normalizeForMatch(r.quote ?? "");
  if (!quote || quote.length > 60 || !normalizeForMatch(question).includes(quote)) return null;
  if (/\d/.test(quote)) {
    // Digits: our own pattern reader must get the same amount from the quote.
    return askAmount(quote) === amount ? { amount, quote: r.quote.trim(), words: false } : null;
  }
  // Words only: there is no Indic number-word parser to confirm it exactly,
  // so it must fit its scale word, and the card asks the user to check it.
  const band = BANDS.find(([re]) => re.test(quote));
  if (!band || amount < band[1] || amount > band[2]) return null;
  return { amount, quote: r.quote.trim(), words: true };
}

export type PriceSource = "user" | "both" | "pattern" | "model" | "disagree";

export type Price = {
  amount: number | null;
  source: PriceSource | null;
  check: boolean; // ask the user to look at it
  quote: string | null; // the words it was read from, when the model read it
  alt: number | null; // the other reader's figure, when they disagree
  suggestion: number | null; // an unconfirmed model reading, offered, never used
};

// Combines the two readers. Only ever uses a figure the user wrote.
export function resolvePrice(question: string, model: ModelReading | null, modelRan: boolean): Price {
  const pattern = askAmount(question);
  const checked = checkReading(question, model);
  const none: Price = { amount: null, source: null, check: false, quote: null, alt: null, suggestion: null };

  if (checked && pattern != null && checked.amount === pattern) {
    return { ...none, amount: pattern, source: "both", quote: checked.quote };
  }
  if (checked && pattern != null) {
    // Both found a real figure in the question, but different ones (a balance
    // and a price, say). The model read the meaning; offer the other.
    return { ...none, amount: checked.amount, source: "disagree", check: true, quote: checked.quote, alt: pattern };
  }
  if (checked) {
    return { ...none, amount: checked.amount, source: "model", check: true, quote: checked.quote };
  }
  if (pattern != null) {
    // The model ran and found nothing it could back up: say how it was read.
    return { ...none, amount: pattern, source: "pattern", check: modelRan };
  }
  // Nothing confirmed. A model reading that failed the check is only offered.
  const raw = model?.amount;
  const offer = typeof raw === "number" && Number.isFinite(raw) ? Math.round(raw * 100) / 100 : null;
  return { ...none, suggestion: offer != null && offer > 0 && offer <= MAX_PRICE ? offer : null };
}

// A price the user typed or picked to correct Kharcha's reading. Same rule as
// the input on the card (parseRupees: digits, optional commas and ₹, at most
// two decimals), so "0x10" or "1e3" can't slip in through the API.
export function userPrice(v: unknown): number | null {
  const n = typeof v === "number" ? (Number.isFinite(v) ? parseRupees(String(v)) : null) : typeof v === "string" ? parseRupees(v) : null;
  if (n == null || n <= 0 || n > MAX_PRICE) return null;
  return n;
}
