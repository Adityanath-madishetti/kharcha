import "server-only";
import { sarvam } from "./client";
import type { ScriptLang } from "@/lib/scripts";

// Sarvam Transliterate: the same word in another script, by sound, not
// meaning ("tamata" → టమాటా, "pyaz" → प्याज़). Used only to widen a search;
// nothing is saved and no figure comes from it.
export async function transliterate(text: string, langs: ScriptLang[]): Promise<string[]> {
  const out = await Promise.all(
    langs.map((lang) =>
      sarvam()
        .text.transliterate({ input: text, source_language_code: "en-IN", target_language_code: lang }, { timeoutInSeconds: 8, maxRetries: 0 })
        .then((r) => (r.transliterated_text ?? "").trim())
        .catch(() => ""),
    ),
  );
  return [...new Set(out.filter((s) => s && s.toLowerCase() !== text.toLowerCase()))];
}
