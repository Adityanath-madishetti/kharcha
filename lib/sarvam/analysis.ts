import "server-only";
import { safeErrorMessage, sarvam } from "./client";
import { CHAT_MODEL } from "./chat";
import { LANGUAGE_LABEL, numbersIn, type AnswerLanguage } from "@/lib/ask";
import { noteFacts, noteNumbers, plainNote, quietNote, sameFigures, type Findings } from "@/lib/analysis";

// Sarvam 105B words the Analysis note: two or three sentences about the one
// finding lib/analysis.ts picked. It is handed the finding as plain lines and
// may repeat only their numbers. Anything else (an invented figure, an empty
// reply, a timeout) and the plain sentence is shown instead. On a month with
// nothing to flag there is no call at all.

// Every comparison is with last month. A reply that talks about a year (a
// translation slip seen in Telugu: "గత ఏడాది") is wrong whatever its numbers.
const YEAR = /\byears?\b|ఏడాది|సంవత్సర|साल|वर्ष|ஆண்டு|வருட|ವರ್ಷ|വർഷ|বছর|বর্ষ|વર્ષ|ਸਾਲ|ବର୍ଷ/i;

export type Note = { text: string; fromModel: boolean; quiet: boolean };

function systemPrompt(lang: AnswerLanguage, tip: string | null, closed: boolean) {
  return `You are Kharcha, a calm money companion for someone in India. Below is one finding about their spending this month, worked out from their own bills. Tell them about it.

Rules:
- Write in ${LANGUAGE_LABEL[lang]}${lang === "en-IN" ? "" : `, in ${LANGUAGE_LABEL[lang]} script, the way people speak it day to day (common English words like Swiggy or EMI are fine)`}.
- 2 or 3 short sentences, under 45 words. With only one or two facts, one or two sentences are enough. Never add a sentence that only restates or comments on the facts.${
    closed ? "\n- This month is over. Write in the past tense, and never say \"this month\"." : ""
  }
- The first fact is the main point: start with it, and never leave it out. If the facts name a category, item or shop behind it, mention it plainly.
- Months are named in the facts; keep them as months. Nothing here is about last year.
- Use only the figures in the facts, written exactly as given, with ₹ and digits. Never calculate, add, round or invent any number, date or percentage.
- Don't explain why they spent; you don't know. Don't guess at weekends, habits or reasons.
- No lectures, no praise, no scolding.${
    tip
      ? ` You may end with one short suggestion: ${tip}. Say it naturally in your own words, as a full sentence. No other advice.`
      : " Give no advice or suggestions at all: just say what is happening."
  }
- Talk to them directly as "you". Reply with the note text only.`;
}

// The only advice the note may give: buying an item where you usually pay less,
// when the facts name that shop.
function tipFor(f: Findings): string | null {
  const t = f.driver?.kind === "overpaid" ? f.overpaid?.top : null;
  return t?.usualShop ? `that they buy ${t.name} at ${t.usualShop}, where they usually pay less` : null;
}

export async function writeNote(f: Findings, lang: AnswerLanguage = "en-IN"): Promise<Note> {
  const facts = noteFacts(f);
  if (!f.driver || !facts.length) return { text: quietNote(f), fromModel: false, quiet: true };
  try {
    const res = await sarvam().chat.completions(
      {
        model: CHAT_MODEL,
        // Thinking off: every figure is handed over. (null turns it off on sarvam-105b; D33.)
        reasoning_effort: null as never,
        temperature: 0.3,
        max_tokens: 300,
        messages: [
          { role: "system", content: systemPrompt(lang, tipFor(f), f.closed) },
          { role: "user", content: `Facts:\n${facts.map((l) => `- ${l}`).join("\n")}` },
        ],
      },
      { timeoutInSeconds: 20, maxRetries: 1 },
    );
    const raw = (res.choices?.[0]?.message?.content ?? "").replace(/\s+/g, " ").trim().replace(/^["“]|["”]$/g, "");
    const text = raw.charAt(0).toUpperCase() + raw.slice(1);
    const allowed = noteNumbers(facts);
    const honest = numbersIn(text).every((n) => allowed.has(n) || allowed.has(Math.round(n)));
    if (text && text.length <= 500 && honest && !YEAR.test(text)) return { text, fromModel: true, quiet: false };
    console.warn("analysis note: 105B reply rejected:", text ? `number check or length: ${text.slice(0, 200)}` : "empty");
  } catch (err) {
    console.error("analysis note: 105B failed:", safeErrorMessage(err));
  }
  return { text: plainNote(f), fromModel: false, quiet: false };
}

// The note in the language picked on this device. Rewritten from the English
// note after it passed its checks, not written again from the facts: two
// separate writings picked different facts (the Telugu dropped "₹377 short"
// and added "8 Swiggy orders"). It must keep exactly the English figures, and
// say nothing about a year; anything else and only the English is shown.
export async function noteIn(english: string, lang: AnswerLanguage): Promise<string | null> {
  if (lang === "en-IN" || !english) return null;
  const label = LANGUAGE_LABEL[lang];
  try {
    const res = await sarvam().chat.completions(
      {
        model: CHAT_MODEL,
        reasoning_effort: null as never, // a faithful rewrite needs no reasoning (D33)
        temperature: 0.2,
        max_tokens: 400,
        messages: [
          {
            role: "system",
            content: `Rewrite the user's note in ${label}, in ${label} script, the way people speak it day to day (common English words like Swiggy or EMI are fine). Say exactly what the note says: the same facts in the same order, nothing added, nothing left out. Keep every figure exactly as written, with ₹ and digits. Keep months as months. Reply with the ${label} note only.`,
          },
          { role: "user", content: english },
        ],
      },
      { timeoutInSeconds: 15, maxRetries: 0 },
    );
    const text = (res.choices?.[0]?.message?.content ?? "").replace(/\s+/g, " ").trim().replace(/^["“]|["”]$/g, "");
    if (text && text.length <= 600 && sameFigures(english, text) && !YEAR.test(text)) return text;
    console.warn("analysis note: 105B rewrite rejected:", text ? `${lang}: ${text.slice(0, 200)}` : "empty");
  } catch (err) {
    console.error("analysis note: 105B rewrite failed:", safeErrorMessage(err));
  }
  return null;
}
