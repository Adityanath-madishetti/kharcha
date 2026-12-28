import "server-only";
import { sarvam } from "./client";
import { baseAudioType } from "./stt";
import { SPOKEN_RULES } from "../spoken";

// Sarvam Dictate (model "dictate-v1") hears a spoken expense and, in the same
// call, writes it as the JSON record SPOKEN_RULES describes. One request
// replaces "speech-to-text, then ask the chat model to structure it".
// - language_code "auto": the person can speak any Indian language or English,
//   code-mixed too. ("unknown", which Saaras takes, is a 400 here.)
// - vocabulary: the shops this person already pays, so "Ratnadeep" or a local
//   stall's name is heard as they write it.
// - The clip is capped at 30 seconds, like Saaras. The recorder stops itself.
// - style.rules asks for digits: Sarvam's docs say Telugu and Tamil number
//   words can otherwise stay words ("ఎనభై"), and seen live, every amount was
//   then dropped by the "was it said?" check in lib/spoken.ts.
// - output.text is a string; lib/spoken.ts parses and checks every field, and
//   keeps an amount only if the person said that figure.

export const DICTATE_MODEL = "dictate-v1";

export type Dictated = {
  heard: string; // the finished text, spoken numbers written as digits
  language: string | null;
  output: string | null; // the JSON record, unparsed; null if Dictate couldn't write one
};

export async function dictateExpense(audio: Blob, filename: string, shops: string[] = []): Promise<Dictated> {
  const type = baseAudioType(audio.type);
  const res = await sarvam().dictate.transcribe(
    {
      file: { data: new Blob([audio], { type: type ?? "" }), filename, contentType: type },
      model: DICTATE_MODEL,
      language_code: "auto",
      output_rules: SPOKEN_RULES,
      style: { rules: "Write every number as digits, for example 80, not ఎనభై or eighty. Write money amounts as the ₹ sign and digits, with no currency word after them, for example ₹80." },
      ...(shops.length ? { vocabulary: shops.slice(0, 50).map((word) => ({ word, description: "a shop this person buys from" })) } : {}),
    },
    { timeoutInSeconds: 30, maxRetries: 1 },
  );
  const heard = (res.text || res.transcript || "").replace(/\s+/g, " ").trim();
  const output = res.output && !res.output.degraded && res.output.text ? res.output.text : null;
  return { heard, language: res.language_code ?? null, output };
}
