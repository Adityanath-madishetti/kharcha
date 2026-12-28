import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/supabase/server";
import { loadHome } from "@/lib/khata";
import { loadKnowledge } from "@/lib/knows";
import { answerLanguage, askFacts, askTimes, guessCategory, MAX_QUESTION, MAX_TIMES } from "@/lib/ask";
import { isCategory } from "@/lib/categories";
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

  // How many times it is paid: the user's choice on the card, else what the
  // question says ("₹120 a day for 4 days"). Never assumed.
  const timesRaw = body?.times;
  if (timesRaw !== undefined && timesRaw !== null && !(Number.isInteger(timesRaw) && timesRaw >= 1 && timesRaw <= MAX_TIMES)) {
    return NextResponse.json({ error: `Pick how many times, from 1 to ${MAX_TIMES}.` }, { status: 400 });
  }
  const readTimes = askTimes(question);
  const times = typeof timesRaw === "number" ? timesRaw : readTimes && "times" in readTimes ? readTimes.times : 1;
  const daily = typeof timesRaw !== "number" && readTimes != null && "daily" in readTimes;
  // The category it falls in: the user's choice on the card, else Sarvam's
  // reading, else keywords. Only used to check a spending cap.
  if (body?.category != null && !isCategory(body.category)) {
    return NextResponse.json({ error: "Pick a category from the list." }, { status: 400 });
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
  const category = isCategory(body?.category)
    ? body.category
    : (read?.category && read.category !== "other" ? read.category : null) ?? guessCategory(question);
  const facts = askFacts({
    amount,
    times,
    category,
    caps: k.rows.filter((r) => r.kind === "target"),
    spentBy: new Map(home.byCategory.map((c) => [c.key as string, c.amount])),
    budget: home.budget,
    spent: home.spent,
    committed: k.committed,
    setAside: k.setAside,
    daysLeft: home.month.daysLeft,
    commitments: k.commitments,
    goals: k.goals,
    // The label and the user's own words, so details like "once a week" reach the answer.
    notes: k.rows
      .filter((r) => r.kind === "context")
      .map((r) => (r.raw_text && r.raw_text.trim() !== (r.label ?? "").trim() ? `${r.label ?? ""} (in their words: ${r.raw_text.trim().slice(0, 160)})` : r.label ?? "")),
  });
  const lang = answerLanguage(question, spoken);
  const { text, fromModel } = await writeAnswer(question, facts, lang);
  // The fallback answer is English: say so, so it is read in an English voice.
  return NextResponse.json({ question, lang: fromModel ? lang : "en-IN", facts, answer: text, fromModel, price, daily });
}
