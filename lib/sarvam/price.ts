import "server-only";
import { safeErrorMessage, sarvam } from "./client";
import { CHAT_MODEL } from "./chat";
import { jsonObject } from "@/lib/knowledge";
import type { ModelReading } from "@/lib/price";
import { CATEGORIES, isCategory, type CategoryKey } from "@/lib/categories";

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
{"amount": number or null, "quote": "the exact words from the question that state the price", "category": one of the category keys below, or null, "shop": "the shop, app or brand they would buy from, in English letters", or null}

Rules:
- The price is what the thing they want to buy costs. If they also mention money they have, a balance, a salary or a date, ignore those.
- "quote" must be copied character for character from the question: the figure and any scale or currency word next to it (₹2,000 / 3k / 20 వేలు / two thousand / 1.5 lakh). Do not translate, reformat or add anything.
- "amount" is the price in rupees as a plain number: k = 1000, thousand = 1000, lakh = 100000, crore = 10000000; number words count (మూడు వేలు = 3000, दो हज़ार = 2000).
- If something is paid every day ("120 a day for 4 days"), the price is the amount paid once (120).
- If there is no price, or you are not sure which figure is the price, use {"amount": null, "quote": ""}.
- "category": what kind of spending the thing is, from these keys: ${CATEGORIES.map((c) => `${c.key} (${c.hint})`).join("; ")}. Food ordered in or eaten out is dining. null if you can't tell.
- "shop": only if the question names where they would buy it (స్విగ్గీ → "Swiggy", डी मार्ट → "D-Mart"). null otherwise; never guess one.`;

const EXAMPLES: [string, ModelReading][] = [
  ["Can I afford ₹3,000 headphones?", { amount: 3000, quote: "₹3,000", category: "shopping" }],
  ["kya main 2000 ka phone le sakta hoon", { amount: 2000, quote: "2000", category: "shopping" }],
  ["I have ₹10,000 left, can I buy a ₹500 shirt?", { amount: 500, quote: "₹500", category: "shopping" }],
  ["ఈ నెల మూడు వేలు పెట్టి షూస్ కొనచ్చా?", { amount: 3000, quote: "మూడు వేలు", category: "shopping" }],
  ["జొమాటోలో 250 కి పిజ్జా ఆర్డర్ చేయొచ్చా?", { amount: 250, quote: "250", category: "dining", shop: "Zomato" }],
  ["Can I spend 150 a day on lunch for the next 5 days?", { amount: 150, quote: "150", category: "dining" }],
  ["salary comes on the 5th, can I get a new phone?", { amount: null, quote: "", category: "shopping" }],
];

const TIMEOUT_MS = 3000;

type PriceRead = { reading: ModelReading | null; ran: boolean; category: CategoryKey | null; shop?: string | null };

export async function readPrice(question: string): Promise<PriceRead> {
  const call = sarvam().chat.completions(
    {
      model: CHAT_MODEL,
      reasoning_effort: null as never, // thinking off (D33)
      temperature: 0,
      max_tokens: 180,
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
    if (!obj) return { reading: null, ran: false, category: null };
    const amount = typeof obj.amount === "number" ? obj.amount : typeof obj.amount === "string" && obj.amount.trim() ? Number(obj.amount) : null;
    const quote = typeof obj.quote === "string" ? obj.quote : "";
    const category = isCategory(obj.category) ? obj.category : null;
    // Only used to match the user's own past bills (lib/habits.ts), never shown.
    const shop = typeof obj.shop === "string" && obj.shop.trim() && obj.shop.trim().toLowerCase() !== "null" ? obj.shop.trim().slice(0, 60) : null;
    return { reading: { amount: amount != null && Number.isFinite(amount) ? amount : null, quote }, ran: true, category, shop };
  } catch (err) {
    call.catch(() => {}); // don't leave an unhandled rejection behind
    console.warn("price read failed:", safeErrorMessage(err));
    return { reading: null, ran: false, category: null };
  }
}
