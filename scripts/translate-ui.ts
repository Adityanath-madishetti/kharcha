// npm run i18n [-- --force]
// Translates the app's own words (lib/i18n/strings.ts) into the ten Indian
// languages of the picker with Sarvam 105B ("sarvam-105b") and writes
// lib/i18n/ui.json. Each label goes with a note on where it appears; every
// result is checked in lib/i18n/check.ts (right script, no English left,
// figures kept) and dropped if it fails, so that label shows English only.
// Sarvam Translate (mayura:v1) was tried first: without context it kept most
// labels in English ("Budget", "Monthly bill") and misread short ones ("Left
// to spend" → "leaving to spend"). Only new strings are sent unless --force.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { sarvam } from "../lib/sarvam/client";
import { CHAT_MODEL } from "../lib/sarvam/chat";
import { jsonObject } from "../lib/knowledge";
import { mapLimit } from "../lib/translate-text";
import { UI_STRINGS, UI_TEXT, type UiString } from "../lib/i18n/strings";
import { LANG_INFO, UI_LANGS, type UiLang } from "../lib/i18n/languages";
import { goodLabel } from "../lib/i18n/check";
import { tidy } from "../lib/i18n/tidy";

type Target = Exclude<UiLang, "en-IN">;

// Hand corrections, applied on every run, for labels the model got wrong or
// that failed the checks for a harmless reason (Bengali digits for 5).
const FIXES: Partial<Record<UiString, Partial<Record<Target, string>>>> = {
  "Save the plan": { "ta-IN": "திட்டத்தைச் சேமிக்கவும்" },
  Khata: { "hi-IN": "खाता", "ta-IN": "கணக்கு" },
  "Ask Kharcha": { "ta-IN": "கர்ச்சாவிடம் கேளுங்கள்" },
  "Rent is ₹8,000 on the 5th": { "bn-IN": "ভাড়া 5 তারিখে ₹8,000" },
  // Bengali kept writing the date in Bengali digits; the example needs the same digits as the English.
  "There's a wedding on the 15th, I need ₹6,000.": { "bn-IN": "15 তারিখে একটা বিয়ে আছে, আমার ₹6,000 লাগবে।" },
  // The model kept answering with other keys for this one ("…" in the label).
  "Kharcha should know…": { "ta-IN": "கர்ச்சாவுக்குத் தெரிய வேண்டியவை…", "pa-IN": "ਖਰਚਾ ਨੂੰ ਪਤਾ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ…" },
};
const FILE = "lib/i18n/ui.json";
const force = process.argv.includes("--force");
const old: Record<string, Partial<Record<UiLang, string>>> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};

const prompt = (lang: Target) => `You translate the labels of Kharcha, a phone app for tracking household spending in India, into ${LANG_INFO[lang].name}.
Each label is shown in small text under the English, so it must say the same thing, as a native speaker would see it in a well-made ${LANG_INFO[lang].name} app.
Rules:
- Write only in ${LANG_INFO[lang].name} script. No English words in Latin letters. Common borrowed words (bill, budget, photo) may be written in ${LANG_INFO[lang].name} script if that is what people say.
- "Kharcha" is the app's name: write it in ${LANG_INFO[lang].name} script.
- Keep it as short as the English. A heading stays a heading, a button stays a button.
- Keep every number as digits exactly as in the English (₹3,000 stays ₹3,000; 5th becomes 5 with the ${LANG_INFO[lang].name} ordinal).
- The note after each label says where it appears; follow it.
Reply with one JSON object only, mapping each English label exactly as given to its translation.`;

async function translate(lang: Target, items: UiString[]): Promise<Record<string, string>> {
  const list = items.map((en) => `${JSON.stringify(en)}  — ${UI_TEXT[en]}`).join("\n");
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await sarvam().chat.completions(
        {
          model: CHAT_MODEL,
          reasoning_effort: null as never, // off: a list of short labels needs no reasoning (D33)
          temperature: 0.2,
          max_tokens: 3000,
          messages: [{ role: "system", content: prompt(lang) }, { role: "user", content: list }],
        },
        { timeoutInSeconds: 60, maxRetries: 0 },
      );
      const content = res.choices?.[0]?.message?.content ?? "";
      const obj = jsonObject(content);
      if (!obj) throw new Error(`no JSON (finish ${res.choices?.[0]?.finish_reason}): ${content.slice(0, 300)}`);
      const out: Record<string, string> = {};
      if (!items.some((en) => en in obj)) throw new Error(`keys don't match: ${JSON.stringify(content.slice(0, 200))}`);
      for (const en of items) {
        const v = typeof obj[en] === "string" ? tidy(en, obj[en] as string) : "";
        if (goodLabel(en, v, lang)) out[en] = v;
        else console.warn(`  ${lang} rejected "${en}" → ${JSON.stringify(v)}`);
      }
      return out;
    } catch (e) {
      console.warn(`  ${lang} attempt ${attempt + 1}: ${(e as Error).message.split("\n")[0]}`);
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
  return {};
}

async function main() {
  const t0 = Date.now();
  const out: Record<string, Partial<Record<UiLang, string>>> = {};
  for (const en of UI_STRINGS) out[en] = force ? {} : { ...old[en] };
  for (const [en, fix] of Object.entries(FIXES)) Object.assign(out[en], fix);
  const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
  const targets = UI_LANGS.filter((l): l is Target => l !== "en-IN" && (!only || only.includes(l)));
  await mapLimit(targets, 2, async (lang) => {
    // Two passes: anything rejected the first time is asked for again on its own list.
    for (let pass = 0; pass < 2; pass++) {
      const todo = UI_STRINGS.filter((en) => !out[en][lang]);
      if (!todo.length) break;
      for (let i = 0; i < todo.length; i += 20) {
        const got = await translate(lang, todo.slice(i, i + 20));
        for (const [en, v] of Object.entries(got)) out[en][lang] = v;
      }
    }
    const missing = UI_STRINGS.filter((en) => !out[en][lang]).length;
    console.log(`${lang}: ${UI_STRINGS.length - missing}/${UI_STRINGS.length}`);
  });
  writeFileSync(FILE, JSON.stringify(out, null, 1) + "\n");
  console.log(`wrote ${FILE} in ${Math.round((Date.now() - t0) / 1000)} s`);
  for (const en of UI_STRINGS) console.log(`${en}  →  te: ${out[en]["te-IN"] ?? "—"}  |  hi: ${out[en]["hi-IN"] ?? "—"}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
