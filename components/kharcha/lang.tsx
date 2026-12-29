"use client";

import { createContext, useContext, type ReactNode } from "react";
import { tr } from "@/lib/i18n";
import { htmlLang, type UiLang } from "@/lib/i18n/languages";

// The extra language the user picked, for client components. The root layout
// reads it from the cookie and provides it here.
const LangContext = createContext<UiLang>("en-IN");

export function LangProvider({ lang, children }: { lang: UiLang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

// One of the app's own labels: the English, with the user's language under it
// (or after it, `inline`). English alone when no language is picked.
// The text must be listed in lib/i18n/strings.ts (a test checks this).
// `lang` overrides the picked language (Ask's badge follows the answer's);
// `fit` keeps the translation to at most two tight lines, cut with … (the bottom tabs).
export function T({ children, inline = false, lang: forced, fit = false }: { children: string; inline?: boolean; lang?: UiLang; fit?: boolean }) {
  const picked = useLang();
  const lang = forced ?? picked;
  const other = tr(lang, children);
  if (!other) return <>{children}</>;
  if (inline) {
    return (
      <>
        {children}
        <span lang={htmlLang(lang)} className="font-semibold opacity-75"> · {other}</span>
      </>
    );
  }
  return (
    <>
      <span className="block">{children}</span>
      <span lang={htmlLang(lang)} className={`text-[0.74em] font-semibold opacity-80 ${fit ? "line-clamp-2 max-w-full leading-[1.2] text-balance [overflow-wrap:anywhere]" : "block leading-snug"}`}>{other}</span>
    </>
  );
}
