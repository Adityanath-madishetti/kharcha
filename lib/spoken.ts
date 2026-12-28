// "Say it": a spoken expense → a draft bill for the confirm screen. Pure, so it
// is unit-tested. Sarvam Dictate (lib/sarvam/dictate.ts) hears the clip and
// writes the record described by SPOKEN_RULES; this file checks every field.
// Nothing is saved from here: the draft opens on the confirm-and-correct
// screen, like a scanned bill.
//
// No invented numbers: an amount is kept only if that figure is in what the
// person said (Dictate's finished text, which writes spoken numbers as
// digits, asked for with a style rule). Any other amount is dropped and left
// for the user to fill in, and the confirm screen says how many were.

import { CATEGORIES, isCategory } from "./categories";
import { asciiDigits } from "./ask";
import type { DraftItem, DraftReceipt } from "./receipts";

export const MAX_SPOKEN_ITEMS = 20;

// The record Dictate is asked for (its output_rules). Every key is described,
// with what to write when it wasn't said, as Sarvam's docs advise.
export const SPOKEN_RULES = `Return only one JSON object with exactly these keys, and no other text. The speaker is telling an expense app what they spent money on. Use null for anything that was not said. Never make up a price.
{
  "merchant": string | null,      // the shop, app, stall or person they paid, as said
  "merchant_en": string | null,   // the same name in English letters
  "days_ago": integer | null,     // 0 for today, 1 for yesterday, 2 for the day before; null if no day was said
  "items": [                      // each thing they paid for, in the order said
    {
      "name": string,             // the thing, in the speaker's own language and script
      "name_en": string,          // the thing in English, e.g. "Tomato", "Auto fare", "Chicken biryani"
      "quantity": string | null,  // amount bought with its unit as said, e.g. "2 kg", "1 litre", "3"
      "amount": number | null,    // rupees paid for this line, digits only; null if not said
      "category": string | null   // one of: ${CATEGORIES.map((c) => `${c.key} (${c.hint})`).join("; ")}
    }
  ],
  "total": number | null          // only if they said a total for everything; never add it up yourself
}`;

const MAX_AMOUNT = 10_000_000;

// Every figure written in the finished text ("₹80", "1,200", "౮౦" → 80, 1200, 80).
export function spokenNumbers(text: string): Set<number> {
  const out = new Set<number>();
  for (const m of asciiDigits(text).match(/\d[\d,]*(?:\.\d+)?/g) ?? []) {
    const n = Number(m.replace(/,/g, ""));
    if (Number.isFinite(n)) out.add(Math.round(n * 100) / 100);
  }
  return out;
}

const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() && v.trim().toLowerCase() !== "null" ? v.trim().slice(0, max) : undefined);

function money(v: unknown, said: Set<number>): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/[₹,\s]/g, "")) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > MAX_AMOUNT) return undefined;
  const r = Math.round(n * 100) / 100;
  return said.has(r) ? r : undefined; // a figure the person didn't say is not used
}

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
};

// The first {...} in Dictate's output, parsed; null if there isn't one.
function firstObject(text: string | null | undefined): Record<string, unknown> | null {
  if (!text) return null;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const v = JSON.parse(text.slice(start, end + 1));
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export type SpokenDraft = { draft: DraftReceipt; dropped: number }; // dropped: amounts removed because they weren't said

export function spokenDraft(output: string | null | undefined, heard: string, today: string): SpokenDraft | null {
  const o = firstObject(output);
  if (!o) return null;
  const said = spokenNumbers(heard);
  let dropped = 0;
  const items: DraftItem[] = [];
  for (const raw of Array.isArray(o.items) ? o.items.slice(0, MAX_SPOKEN_ITEMS) : []) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const name = str(r.name) ?? str(r.name_en);
    if (!name) continue;
    const amount = money(r.amount, said);
    if (amount === undefined && r.amount != null && r.amount !== "") dropped++;
    const name_en = str(r.name_en);
    items.push({
      name,
      ...(name_en && name_en !== name ? { name_en } : {}),
      ...(str(r.quantity, 50) ? { quantity: str(r.quantity, 50) } : {}),
      ...(amount !== undefined ? { amount } : {}),
      ...(isCategory(r.category) ? { category: r.category } : {}),
    });
  }
  const total = money(o.total, said);
  if (total === undefined && o.total != null && o.total !== "") dropped++;
  const days = typeof o.days_ago === "number" && Number.isInteger(o.days_ago) && o.days_ago >= 0 && o.days_ago <= 31 ? o.days_ago : 0;
  // No shop said ("auto, 60 rupees"): name the entry after what it was for,
  // as the form's "Shop or what it was for" field does.
  const merchant = str(o.merchant) ?? (items.length ? items[0].name : undefined);
  const merchant_en = str(o.merchant) ? str(o.merchant_en) : items[0]?.name_en;
  // No total said: when every line has an amount, the total is their sum,
  // worked out here (the model is told never to add up).
  const sum = items.length && items.every((i) => i.amount != null) ? Math.round(items.reduce((t, i) => t + i.amount!, 0) * 100) / 100 : undefined;
  const draft: DraftReceipt = {
    source_type: "spoken",
    date: addDays(today, days),
    ...(merchant ? { merchant } : {}),
    ...(merchant_en && merchant_en !== merchant ? { merchant_en } : {}),
    ...(total !== undefined ? { total } : sum !== undefined ? { total: sum } : {}),
    items,
  };
  if (!items.length && draft.total == null && !merchant) return null;
  return { draft, dropped };
}
