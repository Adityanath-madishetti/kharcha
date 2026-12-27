// npm run try:ask — asks Sarvam 105B a few "can I afford it?" questions over a
// fixed set of figures, in several languages, and checks every number in each
// answer was handed over. Speaks the first answer with Bulbul to check the voice.
import { askAmount, askFacts, answerLanguage, checkAnswer } from "../lib/ask";
import { writeAnswer } from "../lib/sarvam/ask";
import { speak } from "../lib/sarvam/tts";
import type { CommitmentStatus, GoalPlan } from "../lib/knowledge";

const rent: CommitmentStatus = { id: "r", label: "House Rent", amount: 8000, category: "rent", monthly: true, counts: true, paid: false, dueDate: "2026-12-30", overdue: false, nextDate: null };
const goa: GoalPlan = { id: "g", label: "Goa trip", amount: 20000, date: "2027-03-31", months: 4, perMonth: 2000, counts: true };
const QUESTIONS = [
  "Can I afford ₹3,000 headphones?",
  "ఈ నెల 3000 పెట్టి హెడ్‌ఫోన్స్ కొనచ్చా?",
  "क्या मैं इस महीने 5000 का फ़ोन कवर और ईयरबड्स ले सकता हूँ?",
  "Can I buy a 12,000 rupee phone this month?",
  "இந்த மாதம் 2000 ரூபாய்க்கு ஷூ வாங்கலாமா?",
];

async function main() {
  for (const [i, q] of QUESTIONS.entries()) {
    const amount = askAmount(q)!;
    // EMPTY=1: an account with no Knows-you cards, to check nothing is invented.
    const empty = process.env.EMPTY === "1";
    const facts = empty
      ? askFacts({ amount, budget: 30000, spent: 12000, committed: 0, setAside: 0, daysLeft: 5, commitments: [], goals: [], notes: [] })
      : askFacts({ amount, budget: 30000, spent: 12000, committed: 8000, setAside: 2000, daysLeft: 5, commitments: [rent], goals: [goa], notes: ["Sister's wedding this month"] });
    const lang = answerLanguage(q);
    const t0 = Date.now();
    const { text, fromModel } = await writeAnswer(q, facts, lang);
    console.log(`\n[${lang}] ${q}\n  amount ${amount} → ${facts.verdict}, ${Date.now() - t0}ms, ${fromModel ? "105B" : "FALLBACK"}, check ${checkAnswer(text, facts)}\n  ${text}`);
    if (i === 1 && process.env.SPEAK === "1") {
      const t1 = Date.now();
      const audio = await speak(text, lang);
      console.log(`  bulbul: ${audio ? Math.round(audio.length * 0.75 / 1024) + " KB" : "none"}, ${Date.now() - t1}ms`);
    }
  }
}
main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
