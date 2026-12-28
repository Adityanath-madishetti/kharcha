import { describe, expect, it } from "vitest";
import { isRomanSearch, scriptsIn } from "@/lib/scripts";

describe("scriptsIn", () => {
  it("lists the scripts used, most used first", () => {
    expect(scriptsIn(["టమాటా", "ఉల్లిపాయ", "प्याज़", "Swiggy", null])).toEqual(["te-IN", "hi-IN"]);
    expect(scriptsIn(["Swiggy", "Apollo"])).toEqual([]);
    expect(scriptsIn(["தக்காளி", "ಟೊಮೆಟೊ", "തക്കാളി", "টমেটো"])).toHaveLength(3);
  });
});

describe("isRomanSearch", () => {
  it("accepts English-letter words of 3 to 40 letters", () => {
    for (const ok of ["tamata", "kottimeera", "D-Mart", "rythu bazar"]) expect(isRomanSearch(ok)).toBe(true);
    for (const no of ["ta", "టమాటా", "80", "a".repeat(41), "milk 2", ""]) expect(isRomanSearch(no)).toBe(false);
  });
});
