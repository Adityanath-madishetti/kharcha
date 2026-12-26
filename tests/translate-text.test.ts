import { describe, expect, it } from "vitest";
import { mapLimit, needsTranslation, normalizeName } from "@/lib/translate-text";

describe("needsTranslation", () => {
  it("skips plain English", () => {
    expect(needsTranslation("SRI LAKSHMI SUPERMARKET")).toBe(false);
    expect(needsTranslation("Rice 5kg @ 64/-")).toBe(false);
  });
  it("catches Indic scripts and code-mixed names", () => {
    expect(needsTranslation("బియ్యం")).toBe(true);
    expect(needsTranslation("आटा")).toBe(true);
    expect(needsTranslation("Toor పప్పు")).toBe(true);
  });
});

describe("mapLimit", () => {
  it("keeps order and never exceeds the limit", async () => {
    let live = 0;
    let peak = 0;
    const out = await mapLimit([30, 10, 20, 5, 15, 25, 1], 3, async (ms) => {
      live++;
      peak = Math.max(peak, live);
      await new Promise((r) => setTimeout(r, ms));
      live--;
      return ms * 2;
    });
    expect(out).toEqual([60, 20, 40, 10, 30, 50, 2]);
    expect(peak).toBeLessThanOrEqual(3);
  });
  it("handles an empty list", async () => {
    expect(await mapLimit([], 4, async (x) => x)).toEqual([]);
  });
});

describe("normalizeName", () => {
  it("lower-cases and trims", () => {
    expect(normalizeName("  Toor   Dal ")).toBe("toor dal");
    expect(normalizeName("")).toBeNull();
    expect(normalizeName(null)).toBeNull();
  });
  it("folds a plain English plural on the last word", () => {
    expect(normalizeName("Tomatoes")).toBe("tomato");
    expect(normalizeName("Tomato")).toBe("tomato");
    expect(normalizeName("Potatoes")).toBe("potato");
    expect(normalizeName("Onions")).toBe("onion");
    expect(normalizeName("Green chillies")).toBe("green chilly");
    expect(normalizeName("Bananas.")).toBe("banana");
    expect(normalizeName("Shoes")).toBe("shoe");
  });
  it("leaves words that only look plural", () => {
    expect(normalizeName("Gas")).toBe("gas");
    expect(normalizeName("Glass")).toBe("glass");
    expect(normalizeName("Asparagus")).toBe("asparagus");
    expect(normalizeName("Toor dal")).toBe("toor dal");
    expect(normalizeName("Rice")).toBe("rice");
  });
});
