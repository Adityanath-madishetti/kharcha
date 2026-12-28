import "server-only";
import { safeErrorMessage, sarvam } from "./client";
import { CHAT_MODEL } from "./chat";
import { capBroken, checkAnswer, LANGUAGE_LABEL, plainAnswer, type AnswerLanguage, type AskFacts } from "@/lib/ask";

// Sarvam 105B writes Ask's answer: two or three sentences around figures that
// were worked out in lib/ask.ts. It never computes. If its reply carries a
// number that wasn't handed over, or the call fails, the plain English answer
// is used instead — a wrong number in front of the user is worse than a dull one.

const inr = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

// The one opening the answer must carry, by verdict. Only this one is shown
// to the model: listing all three made it sometimes pick the wrong one.
const OPENING = {
  fine: "Yes, you can afford it",
  tight: "Yes, but it will be tight",
  over: "Not this month",
  no_budget: "",
  cap: "You can afford it from your budget, but it breaks a spending limit you set",
} as const;
const opening = (f: AskFacts) => OPENING[capBroken(f) ? "cap" : f.verdict];

function factSheet(f: AskFacts): string {
  const lines = [
    f.times > 1
      ? `- the total: ${inr(f.amount)} (${inr(f.unit)} a time, ${f.times} times)`
      : `- the price: ${inr(f.amount)}`,
    `- money you can still spend this month: ${inr(f.left!)}`,
    f.leftAfter! >= 0 ? `- money left after buying it: ${inr(f.leftAfter!)}` : `- how much short you would be: ${inr(f.short!)}`,
    `- days left in the month: ${f.daysLeft}`,
  ];
  // The per-day figure before buying only matters when the drop is the point.
  if (f.verdict === "tight" && f.perDay != null) lines.push(`- safe to spend per day before buying it: ${inr(f.perDay)}`);
  if (f.perDayAfter != null) lines.push(`- safe to spend per day after buying it: ${inr(f.perDayAfter)}`);
  if (f.cap) {
    const c = f.cap;
    lines.push(`- a spending limit they set: ${c.label}, ${inr(c.limit)} a month; spent on it so far this month: ${inr(c.spent)}`);
    if (c.over != null) lines.push(`- this purchase would take that limit over by: ${inr(c.over)}${c.leftBefore <= 0 ? " (the limit is already used up)" : ""}`);
    else lines.push(`- left in that limit after buying it: ${inr(c.leftAfter)}`);
  }
  for (const u of f.upcoming) lines.push(`- a payment due this month, already kept aside: ${u.label} ${inr(u.amount)}${u.date ? `, on the ${Number(u.date.slice(8, 10))}` : ""}`);
  for (const g of f.goals) lines.push(`- this month's saving for a goal, already kept aside: ${g.label} ${inr(g.perMonth)}`);
  for (const n of f.notes) lines.push(`- something you told Kharcha: "${n}"`);
  if (!f.upcoming.length && !f.goals.length && !f.notes.length) lines.push("- no payments, goals or notes are recorded: mention none");
  return lines.join("\n");
}

function systemPrompt(lang: AnswerLanguage, f: AskFacts) {
  const covered = f.upcoming.length + f.goals.length > 0;
  return `You are Kharcha, a calm money companion for someone in India. They asked whether they can afford something this month. The facts below were worked out from their real budget, bills, payments and goals. Answer them.

Rules:
- Write in ${LANGUAGE_LABEL[lang]}${lang === "en-IN" ? "" : `, in ${LANGUAGE_LABEL[lang]} script, the way people speak it day to day (common English words like phone or EMI are fine)`}.
- 2 or 3 short sentences, under 50 words. It will be read aloud.
- The decision is already made. Your first sentence must mean: "${opening(f)}". Do not soften or change it.${
    capBroken(f) ? "\n- Say how far over the limit it goes, using the figure given." : ""
  }
- Use only the figures in the facts, written exactly as given, with ₹ and digits. Never calculate, round or invent any other number, date or percentage.
- Mention only payments, goals and notes that appear in the facts. Never mention rent, EMIs, bills or savings that are not listed.${
    covered
      ? "\n- Listed payments and goals are already kept aside in the money they can still spend. If you mention one, say it is already kept aside; never suggest they still need to pay or save for it from what is left."
      : ""
  }
- Money already kept aside for goals is separate. Never say this purchase comes out of, or fits within, a goal's money.
- Notes are things they told Kharcha. If no note is listed, never say "you mentioned" or "your note"; their question is not a note. Mention one only when it is about this same kind of spending (a note about ordering food bears on food, not on headphones), and never tie a figure to it.${
    f.times > 1 ? "\n- It is paid several times: mention the total once." : ""
  }
- Don't copy the English labels from the facts into another language; say it naturally.
- No lectures, no praise, no advice about their life. Plain and kind.
- Talk to them directly as "you". Reply with the answer text only.`;
}

// English replies can be checked for the right opening; a "fine" answer that
// says "tight" (or the reverse) is thrown away. Other languages rely on the
// prompt, and the verdict pill and figures on the card are always arithmetic.
function opensRight(text: string, f: AskFacts, lang: AnswerLanguage): boolean {
  if (lang !== "en-IN") return true;
  const first = text.split(/[.!?]/)[0].toLowerCase();
  if (capBroken(f)) return /limit|cap/.test(text.toLowerCase()) && !/\bnot this month\b|\bcan'?t\b|cannot/.test(first);
  if (f.verdict === "over") return /\bnot\b|\bno\b|\bcan'?t\b|cannot/.test(first);
  if (/\bnot this month\b|\bcan'?t\b|cannot/.test(first)) return false;
  return f.verdict === "tight" ? /tight/.test(first) : !/tight/.test(first);
}

export async function writeAnswer(question: string, facts: AskFacts, lang: AnswerLanguage): Promise<{ text: string; fromModel: boolean }> {
  if (facts.verdict === "no_budget") return { text: plainAnswer(facts), fromModel: false };
  try {
    const res = await sarvam().chat.completions(
      {
        model: CHAT_MODEL,
        // Reasoning off: every figure is handed over, so there is nothing to
        // work out, and with reasoning on the hidden thinking used up the
        // token budget and left the answer empty. checkAnswer() guards the
        // numbers either way. (null is how sarvam-105b turns thinking off.)
        reasoning_effort: null as never,
        temperature: 0.3,
        max_tokens: 400,
        messages: [
          { role: "system", content: systemPrompt(lang, facts) },
          { role: "user", content: `Facts:\n${factSheet(facts)}\n\nTheir question: ${question}` },
        ],
      },
      { timeoutInSeconds: 40, maxRetries: 1 },
    );
    const raw = (res.choices?.[0]?.message?.content ?? "").replace(/\s+/g, " ").trim().replace(/^["“]|["”]$/g, "");
    const text = raw.charAt(0).toUpperCase() + raw.slice(1);
    if (text && text.length <= 600 && checkAnswer(text, facts) && opensRight(text, facts, lang)) return { text, fromModel: true };
    console.warn("ask: 105B reply rejected:", text ? `number check or length: ${text.slice(0, 200)}` : `empty (finish_reason ${res.choices?.[0]?.finish_reason})`);
  } catch (err) {
    console.error("ask: 105B failed:", safeErrorMessage(err));
  }
  return { text: plainAnswer(facts), fromModel: false };
}
