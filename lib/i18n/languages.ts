// The languages Kharcha can show beside English (D25, D43). English is always
// on screen; the user may add one of these. All eleven are covered end to end
// by Sarvam: Translate (mayura:v1) for the app's words, Sarvam 105B for
// answers, Bulbul for speaking them (Odia has no voice yet, so Odia answers
// are shown, not spoken). Speech input is wider: Saaras hears 22 languages
// whatever is picked here.

export const UI_LANGS = ["en-IN", "hi-IN", "bn-IN", "mr-IN", "te-IN", "ta-IN", "gu-IN", "kn-IN", "ml-IN", "od-IN", "pa-IN"] as const;
export type UiLang = (typeof UI_LANGS)[number];

export const LANG_INFO: Record<UiLang, { name: string; native: string }> = {
  "en-IN": { name: "English", native: "English" },
  "hi-IN": { name: "Hindi", native: "हिन्दी" },
  "bn-IN": { name: "Bengali", native: "বাংলা" },
  "mr-IN": { name: "Marathi", native: "मराठी" },
  "te-IN": { name: "Telugu", native: "తెలుగు" },
  "ta-IN": { name: "Tamil", native: "தமிழ்" },
  "gu-IN": { name: "Gujarati", native: "ગુજરાતી" },
  "kn-IN": { name: "Kannada", native: "ಕನ್ನಡ" },
  "ml-IN": { name: "Malayalam", native: "മലയാളം" },
  "od-IN": { name: "Odia", native: "ଓଡ଼ିଆ" },
  "pa-IN": { name: "Punjabi", native: "ਪੰਜਾਬੀ" },
};

// A device setting, kept in a cookie so it works before sign-in and for
// guests, and server pages can read it without a database call.
export const LANG_COOKIE = "kharcha-lang";
export const DEMO_LANG: UiLang = "te-IN";

export function isUiLang(v: unknown): v is UiLang {
  return typeof v === "string" && (UI_LANGS as readonly string[]).includes(v);
}

// The HTML lang attribute ("te", "hi") so browsers pick the right font and voice.
export const htmlLang = (l: UiLang) => l.slice(0, 2) === "od" ? "or" : l.slice(0, 2);
