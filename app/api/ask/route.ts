import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/supabase/server";
import { loadHome } from "@/lib/khata";
import { loadKnowledge } from "@/lib/knows";
import { answerLanguage, askFacts, MAX_QUESTION } from "@/lib/ask";
import { resolvePrice, userPrice, type Price } from "@/lib/price";
import { writeAnswer } from "@/lib/sarvam/ask";
import { readPrice } from "@/lib/sarvam/price";

// "Can I afford this?" The price is read from the question by two readers and
// only a figure the user wrote is used (lib/price.ts, D34), or the price the
// user typed to correct it. The figures come from the user's own budget, bills
// and Knows-you cards (as the user, under RLS), and Sarvam 105B only words the
// answer. Saves nothing.

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await currentUserId())) {
    return NextResponse.json({ error: "Sign in to ask Kharcha." }, { status: 401 });
  }
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Send JSON." }, { status: 415 });
  }
  const body = await req.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.replace(/\s+/g, " ").trim() : "";
  const spoken = typeof body?.language === "string" ? body.language : null;
  if (!question) return NextResponse.json({ error: "Ask something, like “Can I afford ₹3,000 headphones?”" }, { status: 400 });
  if (question.length > MAX_QUESTION) {
    return NextResponse.json({ error: `Keep the question under ${MAX_QUESTION} characters.` }, { status: 400 });
  }
  // A price the user typed to correct Kharcha's reading wins outright.
  const typed = body?.amount !== undefined && body?.amount !== null ? userPrice(body.amount) : null;
  if (body?.amount !== undefined && body?.amount !== null && typed == null) {
    return NextResponse.json({ error: "Enter the price as a number, like 3000." }, { status: 400 });
  }

  // The price reader runs alongside the database reads, so it adds no wait.
  const [home, k, read] = await Promise.all([
    loadHome(),
    loadKnowledge(),
    typed != null ? Promise.resolve(null) : readPrice(question),
  ]);
  const price: Price =
    typed != null
      ? { amount: typed, source: "user", check: false, quote: null, alt: null, suggestion: null }
      : resolvePrice(question, read?.reading ?? null, read?.ran ?? false);
  if (price.amount == null) {
    return NextResponse.json(
      { error: "Kharcha couldn't find the price. Type it below, or ask like “Can I afford ₹3,000 headphones?”", needsAmount: true, suggestion: price.suggestion },
      { status: 422 },
    );
  }
  const amount = price.amount;
  // Without the payments and goals the answer would be too generous: refuse
  // rather than say yes on half the picture.
  if (k.failed) {
    return NextResponse.json({ error: "Kharcha couldn't load your payments and goals just now. Try again in a moment." }, { status: 503 });
  }
  const facts = askFacts({
    amount,
    budget: home.budget,
    spent: home.spent,
    committed: k.committed,
    setAside: k.setAside,
    daysLeft: home.month.daysLeft,
    commitments: k.commitments,
    goals: k.goals,
    notes: k.rows.filter((r) => r.kind === "context").map((r) => r.label ?? ""),
  });
  const lang = answerLanguage(question, spoken);
  const { text, fromModel } = await writeAnswer(question, facts, lang);
  // The fallback answer is English: say so, so it is read in an English voice.
  return NextResponse.json({ question, lang: fromModel ? lang : "en-IN", facts, answer: text, fromModel, price });
}
