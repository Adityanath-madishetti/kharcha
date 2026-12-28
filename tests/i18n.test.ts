import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ui from "@/lib/i18n/ui.json";
import { tr } from "@/lib/i18n";
import { UI_STRINGS } from "@/lib/i18n/strings";
import { UI_LANGS, LANG_INFO, isUiLang, htmlLang, type UiLang } from "@/lib/i18n/languages";
import { goodLabel } from "@/lib/i18n/check";
import { tidy } from "@/lib/i18n/tidy";
import { backTo } from "@/lib/i18n/back";
import { withMine } from "@/lib/i18n/examples";
import { pickVoice, VOICED } from "@/lib/voice";
import { ANSWER_LANGUAGES, soundOpening } from "@/lib/ask";

const TABLE = ui as Record<string, Partial<Record<UiLang, string>>>;
const TARGETS = UI_LANGS.filter((l) => l !== "en-IN") as Exclude<UiLang, "en-IN">[];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return f === "node_modules" ? [] : sources(p);
    return p.endsWith(".tsx") ? [p] : [];
  });
}

describe("languages", () => {
  it("offers English and the ten Indian languages Ask can answer in", () => {
    expect(UI_LANGS).toHaveLength(11);
    expect([...UI_LANGS].sort()).toEqual([...ANSWER_LANGUAGES].sort());
    for (const l of UI_LANGS) expect(LANG_INFO[l].native).toBeTruthy();
  });
  it("accepts only known codes from the cookie", () => {
    expect(isUiLang("te-IN")).toBe(true);
    expect(isUiLang("xx-IN")).toBe(false);
    expect(isUiLang(undefined)).toBe(false);
    expect(htmlLang("od-IN")).toBe("or");
    expect(htmlLang("te-IN")).toBe("te");
  });
});

describe("the translated labels", () => {
  it("has every label in all ten languages, each passing the checks", () => {
    for (const en of UI_STRINGS) {
      for (const l of TARGETS) {
        const t = TABLE[en]?.[l];
        expect(t, `${l} "${en}"`).toBeTruthy();
        expect(goodLabel(en, t!, l), `${l} "${en}" → ${t}`).toBe(true);
      }
    }
  });
  it("keeps nothing stale in ui.json", () => {
    expect(Object.keys(TABLE).sort()).toEqual([...UI_STRINGS].sort());
  });
  it("lists every literal <T> label used in the app", () => {
    const used = new Set<string>();
    for (const f of [...sources("app"), ...sources("components")]) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(/<T(?: inline)?>(?:\{"([^"]+)"\}|([^<{]+))<\/T>/g)) used.add((m[1] ?? m[2]).trim());
    }
    expect(used.size).toBeGreaterThan(20);
    for (const en of used) expect(UI_STRINGS, en).toContain(en);
  });
  it("covers the labels passed in as values (tabs, Ask badges, Knows you groups, screen titles)", () => {
    for (const en of ["Khata", "Analysis", "Ask", "Knows you", "Yes", "Yes, but it's tight", "Not this month", "Set a budget first", "Yes, but over your limit", "Payments", "Goals", "Keep in mind", "Spending caps", "Add a kharcha", "Ask Kharcha", "All spending", "Check a monthly bill", "Language"]) {
      expect(UI_STRINGS).toContain(en);
    }
  });
});

describe("tr", () => {
  it("returns nothing for English or an unknown label", () => {
    expect(tr("en-IN", "Left to spend")).toBeNull();
    expect(tr("te-IN", "Not a label")).toBeNull();
    expect(tr("te-IN", "Left to spend")).toMatch(/[\u0C00-\u0C7F]/);
  });
});

describe("goodLabel and tidy", () => {
  it("rejects English left in, the wrong script and lost figures", () => {
    expect(goodLabel("Budget", "బడ్జెట్", "te-IN")).toBe(true);
    expect(goodLabel("Budget", "Budget", "te-IN")).toBe(false);
    expect(goodLabel("Budget", "बजट", "te-IN")).toBe(false);
    expect(goodLabel("Rent is ₹8,000 on the 5th", "5వ తేదీన అద్దె ₹8,000", "te-IN")).toBe(true);
    expect(goodLabel("Rent is ₹8,000 on the 5th", "అద్దె ₹8,000", "te-IN")).toBe(false);
    expect(goodLabel("Monthly bill", "Monthly bill చేయండి", "te-IN")).toBe(false);
  });
  it("drops quotes and a full stop the English didn't have", () => {
    expect(tidy("Budget", "“బడ్జెట్।”")).toBe("బడ్జెట్");
    expect(tidy("Is this right?", " ఇది సరైనదేనా? ")).toBe("ఇది సరైనదేనా?");
  });
});

describe("backTo", () => {
  it("returns only paths inside the app", () => {
    expect(backTo("/analysis")).toBe("/analysis");
    expect(backTo("/login")).toBe("/login");
    expect(backTo("//evil.example")).toBe("/");
    expect(backTo("/\\evil.example")).toBe("/");
    expect(backTo("https://evil.example")).toBe("/");
    expect(backTo(null)).toBe("/");
    expect(backTo("/" + "a".repeat(300))).toBe("/");
  });
});

describe("withMine", () => {
  const ask = ["Can I afford ₹3,000 headphones?", "ఈ నెల 2000 పెట్టి షూస్ కొనచ్చా?", "क्या मैं 5000 का फ़ोन ले सकता हूँ?"];
  it("adds the picked language second", () => {
    const out = withMine(ask, ask[0], "ta-IN", 3);
    expect(out[0]).toBe(ask[0]);
    expect(out[1]).toMatch(/[\u0B80-\u0BFF]/);
    expect(out).toHaveLength(3);
  });
  it("leaves the list alone for English, or when that script is already there", () => {
    expect(withMine(ask, ask[0], "en-IN", 3)).toEqual(ask);
    expect(withMine(ask, ask[0], "te-IN", 3)).toEqual(ask);
    expect(withMine(ask, ask[0], "hi-IN", 3)).toEqual(ask);
  });
  it("adds Marathi beside a Hindi example, which shares its script", () => {
    expect(withMine(ask, ask[0], "mr-IN", 3)[1]).toBe(tr("mr-IN", ask[0]));
  });
});

describe("pickVoice", () => {
  it("reads the user's language aloud, else English", () => {
    expect(pickVoice([{ lang: "en-IN", text: "a" }, { lang: "te-IN", text: "b" }])).toEqual({ lang: "te-IN", text: "b" });
    expect(pickVoice([{ lang: "ta-IN", text: "b" }, { lang: "en-IN", text: "a" }])).toEqual({ lang: "ta-IN", text: "b" });
    expect(pickVoice([{ lang: "en-IN", text: "a" }, { lang: "od-IN", text: "b" }])).toEqual({ lang: "en-IN", text: "a" });
    expect(pickVoice([{ lang: "en-IN", text: "a" }])).toEqual({ lang: "en-IN", text: "a" });
  });
  it("matches the Bulbul voices in lib/sarvam/tts.ts", () => {
    const tts = readFileSync("lib/sarvam/tts.ts", "utf8");
    const voiced = [...tts.matchAll(/"([a-z]{2}-IN)": "[a-z_]+"/g)].map((m) => m[1]).sort();
    expect([...VOICED].sort()).toEqual(voiced);
  });
});

describe("soundOpening", () => {
  const ok = (t: string) => !/619|₹50\b/.test(t);
  it("keeps a whole answer that passes", () => {
    expect(soundOpening("Not this month. You have ₹522 left.", ok)).toBe("Not this month. You have ₹522 left.");
  });
  it("drops a last sentence with a made-up figure, in any script", () => {
    expect(soundOpening("Not this month. You have ₹522 left. You spend ₹619 a day.", ok)).toBe("Not this month. You have ₹522 left.");
    expect(soundOpening("ଏହି ମାସରେ ସମ୍ଭବ ନୁହେଁ। ₹522 ଅଛି। ଦିନକୁ ₹619 ଖର୍ଚ୍ଚ।", ok)).toBe("ଏହି ମାସରେ ସମ୍ଭବ ନୁହେଁ। ₹522 ଅଛି।");
  });
  it("gives up when even the first sentence fails", () => {
    expect(soundOpening("You spend ₹619 a day. Not this month.", ok)).toBeNull();
  });
});
