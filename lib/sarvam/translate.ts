import "server-only";
import { sarvam } from "./client";
import { mapLimit, needsTranslation } from "@/lib/translate-text";

// Sarvam Translate (model "mayura:v1") powers "Show in English".
// - source_language_code "auto": slips are code-mixed, and mayura detects the
//   language itself (sarvam-translate:v1 cannot).
// - One call per name. Tested Dec 26 on a Telugu slip: batching names into one
//   newline-joined call made the model answer "Transliteration (English)" and
//   mistranslate (ఆవాలు → "Coriander seeds", సబ్బులు → "Oils"); one name per
//   call gave "Mustard" and "Soaps". Cost is per character, so the same either way.
// Originals are never overwritten; callers store the English beside them.

export const TRANSLATE_MODEL = "mayura:v1";
const PARALLEL = 6;

async function translateOne(input: string): Promise<string> {
  const res = await sarvam().text.translate({
    input: input.slice(0, 1000), // mayura:v1's per-call cap
    source_language_code: "auto",
    target_language_code: "en-IN",
    model: TRANSLATE_MODEL,
    mode: "formal",
  });
  return (res.translated_text ?? "").replace(/\s+/g, " ").trim();
}

// Returns one English string per input, in order. Text that is already plain
// English/ASCII is passed through untouched (no call, no cost). Repeated names
// are translated once.
export async function toEnglish(texts: string[]): Promise<string[]> {
  const out = texts.map((t) => t.replace(/\s+/g, " ").trim());
  const unique = [...new Set(out.filter(needsTranslation))];
  if (!unique.length) return out;
  const english = await mapLimit(unique, PARALLEL, translateOne);
  const map = new Map(unique.map((t, i) => [t, english[i] || t]));
  return out.map((t) => map.get(t) ?? t);
}
