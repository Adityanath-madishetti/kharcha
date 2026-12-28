import type { Metadata, Viewport } from "next";
import { Baloo_2, Baloo_Tammudu_2 } from "next/font/google";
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

export const metadata: Metadata = {
  title: "Kharcha",
  description:
    "Reads handwritten Indic receipts, knows what you've committed, and answers before you spend.",
  appleWebApp: { capable: true, title: "Kharcha", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#9e1b4f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${baloo.variable} ${balooTe.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
