import "server-only";
import { sarvam } from "./client";
import { CATEGORIES } from "@/lib/categories";
import { cleanCard, jsonObject, MAX_CARDS, rollForward, type Card } from "@/lib/knowledge";

// Sarvam 105B ("sarvam-105b") reads what the user tells Kharcha, in any
// language or script, and proposes typed cards. It only proposes: every card
// is cleaned (lib/knowledge.ts) and confirmed by the user before it is saved,
// and no figure it returns is used unless the user's own words contained it.
//
// Plain JSON in the reply, with reasoning on — not response_format json_schema.
// Tested Dec 26: under a strict json_schema the model skipped reasoning and
// filled the array with invented cards ("Rent ₹15,000", "Vacation fund ₹50,000"
// for a note about eating out), then ran on with whitespace to max_tokens.
// With reasoning "low" and no response_format it got the test notes right,
// including next year's date for "by June", in 2–4 s.

export const CHAT_MODEL = "sarvam-105b";

const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });

function systemPrompt(today: string) {
  const cats = CATEGORIES.map((c) => `${c.key} (${c.hint})`).join("; ");
  return `You read short notes that people in India write to their expense app, Kharcha, about their money life. Notes can be in any Indian language, English, or a mix, in any script. Turn each note into cards. Today is ${today} (${weekday(today)}). Money is in Indian rupees.

Kinds of card:
- commitment: a payment that will have to go out. Regular ones: rent, EMI, loan, SIP, chit fund, insurance premium, school or college fees, subscriptions, phone or internet bills, maid or driver salary. These repeat every month unless the note says otherwise: due_day = the day of the month if the note gives one, else null; date = null. A one-off payment coming up ("a gift of 5000 on the 10th", "car service next Friday"): date = that date as YYYY-MM-DD (the next such date on or after today), due_day = null. Set category to the best fit (rent for house rent or PG, bills for utilities, phone, internet, EMIs, insurance and subscriptions, education for fees).
- goal: saving up an amount by some time. amount = the amount to save. date = the deadline as YYYY-MM-DD: a month alone means the last day of that month, in the next year if that month has already passed this year; a year alone means 31 December of it; no time given means null. due_day = null, category = null.
- target: a cap on monthly spending in one category ("keep groceries under 5000", "eat out less than 2000 a month"). amount = the cap; category is required. due_day = null, date = null.
- context: anything else that should shape money advice: events ("a wedding in the family this month"), intentions ("trying to eat out less"), circumstances ("salary comes on the 1st", "I share the flat with 3 friends"). amount, due_day, date and category are all null.

Rules:
- label: 1 to 4 English words naming the thing ("Rent", "Goa trip", "Groceries", "Salary day"). Always English, whatever language the note is in. For context, a short English summary of the note, up to 10 words, that keeps every specific the note gives: how often, how many, how much, which shop or app, from when ("Order from Swiggy only once a week", "No snacks after 10 pm", "Wedding in the family on the 14th"). Never shorten "once a week" to "less".
- amount: a plain number of rupees. Read words and shorthand in any language: 8k = 8000, 1.5 lakh = 150000, ఎనిమిది వేలు = 8000, बीस हज़ार = 20000. "About 1200" is 1200. If the note gives no amount, use null. Never make one up.
- One card per fact, at most ${MAX_CARDS}. Don't add a context card that only repeats another card. If the note says nothing worth remembering about money, return an empty list.
- due_day only when the note names a day. Never fill one in.
- unsure: if something that matters is ambiguous or missing (whether a payment repeats, which month, an amount that reads two ways, a cap with no clear category), one short English question for the user. Otherwise null. Never invent details to avoid asking.
- Use only what the note says. Don't add names, people, places or reasons it doesn't mention.
- category is one of: ${cats}; or null.

Reply with only one JSON object, no other text:
{"cards":[{"kind":"commitment"|"goal"|"target"|"context","label":string,"amount":number|null,"due_day":integer|null,"date":"YYYY-MM-DD"|null,"category":string|null,"unsure":string|null}]}`;
}

export type ParseResult = { cards: Card[] };

export async function parseKnowledge(text: string, today: string): Promise<ParseResult> {
  const res = await sarvam().chat.completions(
    {
      model: CHAT_MODEL,
      reasoning_effort: "low",
      temperature: 0.2,
      max_tokens: 4000, // reasoning used up to ~1,800 tokens in testing
      messages: [
        { role: "system", content: systemPrompt(today) },
        { role: "user", content: text },
      ],
    },
    { timeoutInSeconds: 45, maxRetries: 1 },
  );
  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error(`105B returned no content (finish_reason ${res.choices?.[0]?.finish_reason ?? "unknown"})`);
  const raw = jsonObject(content)?.cards;
  if (raw === undefined) throw new Error("105B's reply had no cards object");
  const cards = (Array.isArray(raw) ? raw : [])
    .map(cleanCard)
    .filter((c): c is Card => c != null)
    .map((c) => ({ ...c, date: rollForward(c.date, today) }))
    .slice(0, MAX_CARDS);
  return { cards };
}
