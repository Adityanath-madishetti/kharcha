// Live check of the cases from the Dec 28 review, on the demo seed's figures:
// Ask with a spending cap and a repeated price, and Knows you keeping detail.
// npm run try:review (calls Sarvam 105B; a few paise).
import { answerLanguage, askFacts, askTimes, guessCategory } from "../lib/ask";
import { resolvePrice } from "../lib/price";
import { readPrice } from "../lib/sarvam/price";
import { writeAnswer } from "../lib/sarvam/ask";
import { parseKnowledge } from "../lib/sarvam/chat";
import { buildDemoSeed } from "../lib/demo-seed";
import { habitFor } from "../lib/habits";
import { todayIST } from "../lib/dates";

// The demo account's bills, for the habit line ("your 3rd Swiggy order in 7 days").
const today = todayIST();
const bills = buildDemoSeed(today).receipts.map((r) => ({ merchant: r.merchant, merchant_en: r.merchant_en, category: r.category, date: r.receipt_date, total: r.total }));

const demo = { budget: 23000, spent: 18478, committed: 0, setAside: 4000, daysLeft: 4, commitments: [], goals: [] };
const caps = [{ label: "Eating out", category: "dining", amount: 3000 }, { label: "Groceries", category: "groceries", amount: 4000 }];
const spentBy = new Map([["dining", 2852], ["groceries", 1900]]);
const notes = ["Order from Swiggy only once a week (in their words: ఇక నుంచి వారానికి ఒక్కసారే Swiggy లో ఆర్డర్ చేయాలి)"];

const QUESTIONS = [
  "ఈ రోజు స్విగ్గీలో ₹289కి బిర్యానీ ఆర్డర్ చేయొచ్చా?",
  "Can I spend ₹289 on dining out tonight and stay within my eating out cap?",
  "Can I afford ₹120 a day for lunch for the next four days?",
  "Can I afford ₹3,000 headphones?",
  "Can I order Swiggy biryani for ₹289 tonight?",
  "क्या मैं आज 150 का पिज़्ज़ा मंगा सकता हूँ?",
  "Can I spend 150 a day on lunch?",
];

async function main() {
  for (const q of QUESTIONS) {
    const read = await readPrice(q);
    const price = resolvePrice(q, read.reading, read.ran);
    const t = askTimes(q);
    const times = t && "times" in t ? t.times : 1;
    const category = (read.category && read.category !== "other" ? read.category : null) ?? guessCategory(q);
    const f = askFacts({ ...demo, amount: price.amount ?? 0, times, category, caps, spentBy, notes });
    f.habit = times === 1 ? habitFor(q, category, bills, today, read.shop) : null;
    const lang = answerLanguage(q);
    const a = await writeAnswer(q, f, lang);
    console.log(`\nQ: ${q}\n   price ${price.amount} (${price.source}) × ${times}${t && "daily" in t ? " [daily?]" : ""} · model cat ${read.category} → ${category} · cap ${f.cap ? `${f.cap.label} over ${f.cap.over}` : "none"} · verdict ${f.verdict} · shop ${read.shop ?? "-"} · habit ${f.habit ? `${f.habit.nth} vs ${f.habit.usual}` : "-"}\n   ${a.fromModel ? "105B" : "FALLBACK"}: ${a.text}`);
  }
  for (const note of ["ఇక నుంచి వారానికి ఒక్కసారే Swiggy లో ఆర్డర్ చేయాలి.", "Don't let me order food more than twice a week", "No snacks after 10 pm, and cabs only when it rains"]) {
    const { cards } = await parseKnowledge(note, "2026-12-28");
    console.log(`\nNOTE: ${note}\n   ${cards.map((c) => `${c.kind}: "${c.label}"${c.amount ? ` ₹${c.amount}` : ""}${c.category ? ` [${c.category}]` : ""}`).join(" | ") || "(no cards)"}`);
  }
}
main();
