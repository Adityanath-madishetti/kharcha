import type { UiLang } from "./languages";

// Checks one translated UI label before it is kept: written in the target
// language's script, no English words left in, and every figure of the
// English (3,000, 5th, 60) still there as digits.

const SCRIPT: Record<Exclude<UiLang, "en-IN">, RegExp> = {
  "hi-IN": /[\u0900-\u097F]/, "mr-IN": /[\u0900-\u097F]/, "bn-IN": /[\u0980-\u09FF]/, "te-IN": /[\u0C00-\u0C7F]/,
  "ta-IN": /[\u0B80-\u0BFF]/, "gu-IN": /[\u0A80-\u0AFF]/, "kn-IN": /[\u0C80-\u0CFF]/, "ml-IN": /[\u0D00-\u0D7F]/,
  "od-IN": /[\u0B00-\u0B7F]/, "pa-IN": /[\u0A00-\u0A7F]/,
};

const figures = (s: string) => (s.match(/\d[\d,]*/g) ?? []).map((n) => n.replace(/,/g, ""));

export function goodLabel(en: string, text: string, lang: Exclude<UiLang, "en-IN">): boolean {
  const t = text.trim();
  if (!t || t.length > en.length * 4 + 30) return false;
  if (!SCRIPT[lang].test(t)) return false;
  if (/[A-Za-z]{3,}/.test(t)) return false; // an English word left untranslated
  const have = figures(t);
  return figures(en).every((n) => have.includes(n));
}
