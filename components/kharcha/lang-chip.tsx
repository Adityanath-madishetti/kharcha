"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import { LANG_INFO, htmlLang } from "@/lib/i18n/languages";
import { useLang } from "./lang";

// The language in the header, one tap from the picker, so it is never buried
// in a menu. `light` for the cream sign-in page; plum band otherwise.
export function LangChip({ light = false }: { light?: boolean }) {
  const lang = useLang();
  const path = usePathname();
  const label = lang === "en-IN" ? "English" : LANG_INFO[lang].native;
  return (
    <Link
      href={`/language?from=${encodeURIComponent(path || "/")}`}
      aria-label={`Language: ${lang === "en-IN" ? "English" : `English and ${LANG_INFO[lang].name}`}. Change`}
      className={`inline-flex h-9 flex-none items-center gap-1.5 rounded-full border-2 px-3 text-[14px] font-extrabold no-underline ${light ? "border-ink bg-white text-ink hover:bg-cream hover:text-ink" : "border-marigold/70 text-marigold hover:bg-white/10 hover:text-marigold"}`}
    >
      <Globe className="size-4" aria-hidden="true" />
      <span lang={htmlLang(lang)}>{label}</span>
    </Link>
  );
}
