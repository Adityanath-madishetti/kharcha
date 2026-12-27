import "server-only";
import { safeErrorMessage, sarvam } from "./client";
import { CHAT_MODEL } from "./chat";
import { jsonObject } from "@/lib/knowledge";
import type { ModelReading } from "@/lib/price";

// Sarvam 105B reads which figure in an Ask question is the price, and must
// quote the words it read it from. Its reading is only a proposal:
// checkReading() in lib/price.ts accepts it only if the quote is in the
// question and says that amount (D34).
// - Plain JSON described in the prompt, not response_format json_schema, which
//   made 105B invent values (D31).
// - Reasoning off and temperature 0: a short, deterministic pick in ~0.3 s.
// - "null if unsure" is a legal answer, so the model never has to make one up.
// - A hard 3-second limit: on timeout or any failure, Ask uses the pattern
//   reader alone, exactly as before.

const SYSTEM = `You find the price in a question someone asks before buying something. The question may be in any Indian language, English, or a mix.

Reply with one JSON object only:
{"amount": number or null, "quote": "the exact words from the question that state the price"}

Rules:
- The price is what the thing they want to buy costs. If they also mention money they have, a balance, a salary or a date, ignore those.
- "quote" must be copied character for character from the question: the figure and any scale or currency word next to it (₹2,000 / 3k / 20 వేలు / two thousand / 1.5 lakh). Do not translate, reformat or add anything.
- "amount" is the price in rupees as a plain number: k = 1000, thousand = 1000, lakh = 100000, crore = 10000000; number words count (మూడు వేలు = 3000, दो हज़ार = 2000).
- If there is no price, or you are not sure which figure is the price, reply {"amount": null, "quote": ""}.`;

const EXAMPLES: [string, ModelReading][] = [
  ["Can I afford ₹3,000 headphones?", { amount: 3000, quote: "₹3,000" }],
  ["kya main 2000 ka phone le sakta hoon", { amount: 2000, quote: "2000" }],
  ["I have ₹10,000 left, can I buy a ₹500 shirt?", { amount: 500, quote: "₹500" }],
  ["ఈ నెల మూడు వేలు పెట్టి షూస్ కొనచ్చా?", { amount: 3000, quote: "మూడు వేలు" }],
  ["salary comes on the 5th, can I get a new phone?", { amount: null, quote: "" }],
];

const TIMEOUT_MS = 3000;

export async function readPrice(question: string): Promise<{ reading: ModelReading | null; ran: boolean }> {
  const call = sarvam().chat.completions(
    {
      model: CHAT_MODEL,
      reasoning_effort: null as never, // thinking off (D33)
      temperature: 0,
      max_tokens: 120,
      messages: [
        { role: "system", content: SYSTEM },
        ...EXAMPLES.flatMap(([q, a]) => [
          { role: "user" as const, content: q },
          { role: "assistant" as const, content: JSON.stringify(a) },
        ]),
        { role: "user", content: question },
      ],
    },
    { timeoutInSeconds: TIMEOUT_MS / 1000, maxRetries: 0 },
  );
  try {
    const res = await Promise.race([
      call,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("price read timed out")), TIMEOUT_MS + 200)),
    ]);
    const obj = jsonObject(res.choices?.[0]?.message?.content ?? "");
    if (!obj) return { reading: null, ran: false };
    const amount = typeof obj.amount === "number" ? obj.amount : typeof obj.amount === "string" && obj.amount.trim() ? Number(obj.amount) : null;
    const quote = typeof obj.quote === "string" ? obj.quote : "";
    return { reading: { amount: amount != null && Number.isFinite(amount) ? amount : null, quote }, ran: true };
  } catch (err) {
    call.catch(() => {}); // don't leave an unhandled rejection behind
    console.warn("price read failed:", safeErrorMessage(err));
    return { reading: null, ran: false };
  }
}
