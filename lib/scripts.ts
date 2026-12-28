// Which Indian scripts a person's bills are written in, and whether a search
// is typed in English letters. Pure, shared by the spending search and its
// route. "tamata" typed in a khata of Telugu slips is sent to Sarvam
// Transliterate for టమాటా (lib/sarvam/transliterate.ts).

export const SCRIPT_LANGS = [
  { lang: "te-IN", re: /[\u0C00-\u0C7F]/ },
  { lang: "hi-IN", re: /[\u0900-\u097F]/ }, // Devanagari: Hindi and Marathi spell items alike
  { lang: "ta-IN", re: /[\u0B80-\u0BFF]/ },
  { lang: "kn-IN", re: /[\u0C80-\u0CFF]/ },
  { lang: "ml-IN", re: /[\u0D00-\u0D7F]/ },
  { lang: "bn-IN", re: /[\u0980-\u09FF]/ },
  { lang: "gu-IN", re: /[\u0A80-\u0AFF]/ },
  { lang: "pa-IN", re: /[\u0A00-\u0A7F]/ },
  { lang: "od-IN", re: /[\u0B00-\u0B7F]/ },
] as const;
export type ScriptLang = (typeof SCRIPT_LANGS)[number]["lang"];
export const MAX_LANGS = 3;

export const isScriptLang = (v: unknown): v is ScriptLang => SCRIPT_LANGS.some((s) => s.lang === v);

// The scripts in these texts, most used first, at most MAX_LANGS.
export function scriptsIn(texts: (string | null | undefined)[]): ScriptLang[] {
  const count = new Map<ScriptLang, number>();
  for (const t of texts) {
    if (!t) continue;
    for (const s of SCRIPT_LANGS) if (s.re.test(t)) count.set(s.lang, (count.get(s.lang) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_LANGS).map(([l]) => l);
}

// A search worth transliterating: English letters only, 3 to 40 of them.
export const isRomanSearch = (q: string) => /^[a-z][a-z .'-]{2,39}$/i.test(q.trim());
