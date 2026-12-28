import Link from "next/link";
import { Check, ChevronLeft } from "lucide-react";
import { Band } from "@/components/kharcha/band";
import { T } from "@/components/kharcha/lang";
import { Screen, btn } from "@/components/kharcha/ui";
import { tr } from "@/lib/i18n";
import { backTo } from "@/lib/i18n/back";
import { LANG_INFO, UI_LANGS, htmlLang } from "@/lib/i18n/languages";
import { currentLang } from "@/lib/i18n/server";
import { setLanguage } from "./actions";

// Pick the one language shown beside English (D25, D43). Open before sign-in
// too, from the sign-in screen.

export default async function LanguagePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { from } = await searchParams;
  const back = backTo(from);
  const lang = await currentLang();
  return (
    <Screen>
      <Band
        title={<T>Language</T>}
        subtitle="English always shows. Add one more."
        left={<Link href={back} aria-label="Back" className={btn.icon}><ChevronLeft className="size-6" strokeWidth={2.2} /></Link>}
      />
      <main className="flex flex-1 flex-col gap-4 px-5 pt-1.5 pb-8">
        <p className="text-[15px] leading-snug font-medium text-ink-soft">
          The app&apos;s labels show in your language under the English. Ask&apos;s answers and the Analysis note come in
          both, and Ask reads the answer aloud in yours. Whatever you pick, you can speak or write to Kharcha in any of
          22 Indian languages.
        </p>
        <ul className="flex flex-col gap-2.5" aria-label="Languages">
          {UI_LANGS.map((code) => {
            const on = code === lang;
            const info = LANG_INFO[code];
            const sample = tr(code, "Left to spend");
            return (
              <li key={code}>
                <form action={setLanguage}>
                  <input type="hidden" name="lang" value={code} />
                  <input type="hidden" name="from" value={back} />
                  <button
                    type="submit"
                    aria-pressed={on}
                    className={`flex min-h-[68px] w-full items-center gap-3 rounded-[16px] border-2 px-4 py-2.5 text-left transition active:translate-y-px ${on ? "border-plum bg-blush/50" : "border-ink bg-white hover:bg-cream"}`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span lang={htmlLang(code)} className="text-[21px] leading-tight font-extrabold text-ink">
                        {code === "en-IN" ? "English only" : info.native}
                      </span>
                      <span className="text-[13px] leading-snug font-medium text-muted-ink">
                        {code === "en-IN" ? "No second language" : <>{info.name} · <span lang={htmlLang(code)}>{sample}</span></>}
                      </span>
                    </span>
                    {on && (
                      <span className="flex size-8 flex-none items-center justify-center rounded-full bg-plum text-white">
                        <Check className="size-5" strokeWidth={3} aria-hidden="true" />
                        <span className="sr-only">Selected</span>
                      </span>
                    )}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
        <p className="text-[13px] leading-snug text-muted-ink">
          Bills keep the words they were written in. Odia answers are shown but not read aloud yet: Sarvam has no Odia voice.
        </p>
      </main>
    </Screen>
  );
}
