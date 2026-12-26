import { describe, expect, it } from "vitest";
import { effectiveDate, monthBounds, relativeDay, todayIST } from "@/lib/dates";

describe("todayIST", () => {
  it("rolls over at midnight India time, not UTC", () => {
    // 19:00 UTC on 25 Dec is 00:30 on 26 Dec in India.
    expect(todayIST(new Date("2026-12-25T19:00:00Z"))).toBe("2026-12-26");
    expect(todayIST(new Date("2026-12-25T18:00:00Z"))).toBe("2026-12-25");
  });
});

describe("monthBounds", () => {
  it("handles December into January", () => {
    expect(monthBounds("2026-12-26")).toEqual({ start: "2026-12-01", next: "2027-01-01", daysInMonth: 31, day: 26, daysLeft: 6 });
  });
  it("counts today in days left on the last day", () => {
    expect(monthBounds("2026-12-31").daysLeft).toBe(1);
  });
  it("knows February in a non-leap year", () => {
    expect(monthBounds("2027-02-10")).toMatchObject({ next: "2027-03-01", daysInMonth: 28 });
  });
});

describe("effectiveDate", () => {
  it("prefers the date on the bill", () => {
    expect(effectiveDate("2026-12-18", "2026-12-25T10:00:00Z")).toBe("2026-12-18");
  });
  it("falls back to the India-time save date", () => {
    expect(effectiveDate(null, "2026-12-25T20:00:00Z")).toBe("2026-12-26");
  });
});

describe("relativeDay", () => {
  it("says today and yesterday, then a date", () => {
    expect(relativeDay("2026-12-26", "2026-12-26")).toBe("today");
    expect(relativeDay("2026-12-25", "2026-12-26")).toBe("yesterday");
    expect(relativeDay("2026-12-20", "2026-12-26")).toBe("20 Dec");
  });
  it("adds the year for an old bill, so 1971 doesn't look like this year", () => {
    expect(relativeDay("1971-05-19", "2026-12-26")).toBe("19 May 1971");
  });
});
