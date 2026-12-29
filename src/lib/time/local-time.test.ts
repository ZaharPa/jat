import { describe, expect, it } from "vitest";
import {
  getLocalDate,
  getLocalDateTime,
  isTimezone,
  parseLocalDateTime,
} from "./local-time";

describe("isTimezone", () => {
  it("accepts only names that exist", () => {
    expect(isTimezone("Europe/Kyiv")).toBe(true);
    for (const name of ["", "Mars/Base", "Europe/Kyiv; x"]) {
      expect(isTimezone(name)).toBe(false);
    }
  });
});

describe("getLocalDate", () => {
  it("gives the day in the timezone, not in UTC", () => {
    const moment = new Date("2026-12-31T23:30:00Z");
    expect(getLocalDate(moment, "UTC")).toBe("2026-12-31");
    expect(getLocalDate(moment, "Europe/Kyiv")).toBe("2027-01-01");
    expect(getLocalDate(moment, "America/New_York")).toBe("2026-12-31");
  });
});

describe("getLocalDateTime", () => {
  it.each([
    ["2026-12-20T08:15:00Z", "Europe/Kyiv", "2026-12-20T10:15"],
    ["2026-07-20T07:15:00Z", "Europe/Kyiv", "2026-07-20T10:15"],
    ["2026-12-31T23:30:00Z", "Asia/Kathmandu", "2027-01-01T05:15"],
    ["2026-12-20T05:00:00Z", "America/New_York", "2026-12-20T00:00"],
  ])("shows %s in %s as %s, and reads it back", (moment, timezone, local) => {
    expect(getLocalDateTime(new Date(moment), timezone)).toBe(local);
    expect(parseLocalDateTime(local, timezone)).toEqual(new Date(moment));
  });
});

describe("parseLocalDateTime", () => {
  const parse = (value: string, timezone = "Europe/Kyiv") =>
    parseLocalDateTime(value, timezone)?.toISOString();

  it("reads a time in the timezone, in winter and summer", () => {
    expect(parse("2026-12-20T10:15")).toBe("2026-12-20T08:15:00.000Z");
    expect(parse("2026-07-20T10:15")).toBe("2026-07-20T07:15:00.000Z");
    expect(parse("2026-12-20T00:00", "America/New_York")).toBe(
      "2026-12-20T05:00:00.000Z",
    );
    expect(parse("2026-12-20T00:00", "Asia/Kathmandu")).toBe(
      "2026-12-19T18:15:00.000Z",
    );
  });

  it("is right on both sides of a clock change", () => {
    // Clocks in Kyiv go from 03:00 to 04:00 on March 29, 2026.
    expect(parse("2026-03-29T02:59")).toBe("2026-03-29T00:59:00.000Z");
    expect(parse("2026-03-29T03:30")).toBeUndefined();
    expect(parse("2026-03-29T04:00")).toBe("2026-03-29T01:00:00.000Z");
    // They go from 04:00 back to 03:00 on October 25, so 03:30 happens twice.
    expect(parse("2026-10-25T03:30")).toBe("2026-10-25T00:30:00.000Z");
    expect(parse("2026-10-25T04:00")).toBe("2026-10-25T02:00:00.000Z");
  });

  it("refuses what is not a real date and time", () => {
    for (const value of [
      "",
      "2026-12-20",
      "2026-02-30T10:00",
      "2026-13-01T10:00",
      "2026-12-20T25:00",
      "0026-12-20T10:00",
      "2026-12-20T10:00Z",
    ]) {
      expect(parse(value)).toBeUndefined();
    }
  });
});
