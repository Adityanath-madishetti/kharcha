import { tr } from "./index";
import type { UiLang } from "./languages";

// Puts an example sentence in the user's picked language second in a list of
// examples (after the English one), unless one in that script is already
// there. Marathi shares Hindi's Devanagari, so it is added beside a Hindi one.
export function withMine(list: readonly string[], key: string, lang: UiLang, max = list.length): string[] {
  const mine = tr(lang, key);
  if (!mine || list.includes(mine)) return [...list].slice(0, max);
  const script = scriptOf(mine);
  if (script && lang !== "mr-IN" && list.some((e) => scriptOf(e) === script)) return [...list].slice(0, max);
  return [list[0], mine, ...list.slice(1)].slice(0, max);
}

// The first Indian script block a sentence uses (Devanagari, Telugu, ...), by its Unicode block.
function scriptOf(s: string): number | null {
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c >= 0x0900 && c <= 0x0d7f) return c >> 7;
  }
  return null;
}
