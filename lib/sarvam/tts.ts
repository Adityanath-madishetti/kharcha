import "server-only";
import { sarvam } from "./client";
import type { AnswerLanguage } from "@/lib/ask";

// Bulbul (model "bulbul:v4-flash") speaks Ask's answer.
// - model must be given: omitting it silently selects v3, where these
//   voice IDs fail.
// - Voice IDs are the full name_language_style form, read from the live
//   roster on Dec 27 (an unknown ID returns 400 with the valid list).
// - Odia has no persona, so Odia answers are shown, not spoken.
// - The text should be in native script; enable_preprocessing reads ₹ and
//   digits as spoken numbers.

export const TTS_MODEL = "bulbul:v4-flash";
export const MAX_SPEAK = 600;

export const VOICE: Partial<Record<AnswerLanguage, string>> = {
  "en-IN": "aparna_en_companion",
  "te-IN": "kavitha_te_conversation",
  "hi-IN": "kavya_hi_conversational",
  "ta-IN": "nila_ta_customer",
  "kn-IN": "chaitra_kn_conversation",
  "ml-IN": "anagha_ml_companion",
  "bn-IN": "roopa_bn_conversational",
  "gu-IN": "pooja_gu_conversational",
  "mr-IN": "ishita_mr_conversational",
  "pa-IN": "anand_pa_conversation",
};

// Returns base64 WAV, or null for a language Bulbul has no voice for.
export async function speak(text: string, lang: AnswerLanguage): Promise<string | null> {
  const speaker = VOICE[lang];
  if (!speaker) return null;
  const res = await sarvam().textToSpeech.convert(
    {
      text: text.slice(0, MAX_SPEAK),
      language_code: lang as "te-IN",
      speaker: speaker as never,
      model: TTS_MODEL,
      enable_preprocessing: true,
    },
    { timeoutInSeconds: 30, maxRetries: 1 },
  );
  return res.audios?.[0] ?? null;
}
