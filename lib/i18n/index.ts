import ui from "./ui.json";
import type { UiLang } from "./languages";

// The user's language for one of the app's own labels, or null when the
// user reads English only or the label has no translation (it then shows in
// English alone, never half-translated).
const TABLE = ui as Record<string, Partial<Record<UiLang, string>>>;

export function tr(lang: UiLang, en: string): string | null {
  if (lang === "en-IN") return null;
  return TABLE[en]?.[lang] ?? null;
}
