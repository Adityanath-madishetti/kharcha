import "server-only";
import { sarvam } from "./client";
import { CHAT_MODEL } from "./chat";
import { jsonObject } from "@/lib/knowledge";
import { cleanArrangement, type Arrangement } from "@/lib/vendor";

// Sarvam 105B ("sarvam-105b") reads how a person describes a delivery
// arrangement ("1 litre a day, 1½ on Sundays, ₹62, we were away 10 to 14") in
// any language and proposes the form fields. It only proposes: the rate and
// away dates are kept only if the person's words contain those figures, and
// the user sees and edits the form before any check runs. It does no sums.
// Plain JSON in the reply, no response_format (D31).

const PROMPT = `People in India describe their monthly delivery from a milkman, newspaper vendor or water supplier. The text can be in any Indian language, English or a mix. Read it and return only one JSON object, no other text:
{
  "item": string,            // in English: "Milk", "Curd", "Newspaper", "Water can"
  "unit": string,            // in English: "litre", "packet", "paper", "can"
  "daily": number,           // the usual quantity each day (½ = 0.5). 1 if not said. 0 if it comes only on some weekdays
  "weekdays": object,        // only days that differ from daily, keys sun mon tue wed thu fri sat, e.g. {"sun": 1.5}; {} if none. "no paper on Sundays" = {"sun": 0}. "2 cans every Monday and Thursday" = daily 0, {"mon": 2, "thu": 2}
  "rate": number | null,     // rupees for one unit, only if said
  "away": [ {"from": integer, "to": integer} ]  // dates of the month with no delivery (away, stopped, holiday); a single day has from = to; "stopped from the 20th" = from 20 to 31; [] if none
}
Use only what the text says. Never make up a rate or dates.`;

export async function readArrangement(text: string): Promise<Arrangement | null> {
  const res = await sarvam().chat.completions(
    {
      model: CHAT_MODEL,
      // Reasoning off: with "low" some sentences ("curd on weekends only,
      // stopped from 20th") reasoned past 5,000 tokens and returned nothing.
      // The answer is six small fields, each checked in lib/vendor.ts.
      reasoning_effort: null as never, // the SDK type lacks null; the API accepts it (D33)
      temperature: 0.1,
      max_tokens: 400,
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: text },
      ],
    },
    { timeoutInSeconds: 30, maxRetries: 1 },
  );
  const content = res.choices?.[0]?.message?.content;
  if (!content) throw new Error(`105B returned no content (finish_reason ${res.choices?.[0]?.finish_reason ?? "unknown"})`);
  return cleanArrangement(jsonObject(content), text);
}
