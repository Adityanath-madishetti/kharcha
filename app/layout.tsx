import type { Metadata, Viewport } from "next";
import { Baloo_2, Baloo_Bhai_2, Baloo_Bhaina_2, Baloo_Chettan_2, Baloo_Da_2, Baloo_Paaji_2, Baloo_Tamma_2, Baloo_Tammudu_2, Baloo_Thambi_2 } from "next/font/google";
import { LangProvider } from "@/components/kharcha/lang";
import { htmlLang } from "@/lib/i18n/languages";
import { currentLang } from "@/lib/i18n/server";
import "./globals.css";

// Baloo 2 carries Latin and Devanagari (Hindi); Baloo Tammudu 2 is the same
// family's Telugu cut, so mixed English/Telugu lines match in weight and size.
const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin", "devanagari"],
  weight: ["500", "600", "700", "800"],
});

const balooTe = Baloo_Tammudu_2({
  variable: "--font-baloo-te",
  subsets: ["telugu"],
  weight: ["500", "600", "700", "800"],
});

// The other scripts of the language picker, each Baloo's own cut so a label
// under the English matches it. Not preloaded: a browser downloads a script's
// file only when that script is on screen. (Font options must be literals.)
const balooTa = Baloo_Thambi_2({ variable: "--font-baloo-ta", subsets: ["tamil"], weight: ["500", "600", "700", "800"], preload: false });
const balooKn = Baloo_Tamma_2({ variable: "--font-baloo-kn", subsets: ["kannada"], weight: ["500", "600", "700", "800"], preload: false });
const balooMl = Baloo_Chettan_2({ variable: "--font-baloo-ml", subsets: ["malayalam"], weight: ["500", "600", "700", "800"], preload: false });
const balooBn = Baloo_Da_2({ variable: "--font-baloo-bn", subsets: ["bengali"], weight: ["500", "600", "700", "800"], preload: false });
const balooGu = Baloo_Bhai_2({ variable: "--font-baloo-gu", subsets: ["gujarati"], weight: ["500", "600", "700", "800"], preload: false });
const balooPa = Baloo_Paaji_2({ variable: "--font-baloo-pa", subsets: ["gurmukhi"], weight: ["500", "600", "700", "800"], preload: false });
const balooOr = Baloo_Bhaina_2({ variable: "--font-baloo-or", subsets: ["oriya"], weight: ["500", "600", "700", "800"], preload: false });
const FONTS = [balooTa, balooKn, balooMl, balooBn, balooGu, balooPa, balooOr].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: "Kharcha",
  description:
    "Reads handwritten Indic receipts, knows what you've committed, and answers before you spend.",
  appleWebApp: { capable: true, title: "Kharcha", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#9e1b4f",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await currentLang();
  return (
    <html lang="en" data-extra-lang={lang === "en-IN" ? undefined : htmlLang(lang)} className={`${baloo.variable} ${balooTe.variable} ${FONTS} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
