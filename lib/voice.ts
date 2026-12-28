import type { AnswerLanguage } from "@/lib/ask";

// Which of the shown answers Ask reads aloud: the one in the user's own
// language when Bulbul has a voice for it, else the English one. Odia has no
// Bulbul voice yet, so an Odia answer is shown and the English one is spoken.
export const VOICED: readonly AnswerLanguage[] = ["en-IN", "te-IN", "hi-IN", "ta-IN", "kn-IN", "ml-IN", "bn-IN", "gu-IN", "mr-IN", "pa-IN"];

export function pickVoice(answers: { lang: AnswerLanguage; text: string }[]): { lang: AnswerLanguage; text: string } | null {
  return answers.find((a) => a.lang !== "en-IN" && VOICED.includes(a.lang)) ?? answers.find((a) => VOICED.includes(a.lang)) ?? null;
}
