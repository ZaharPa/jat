import { describe, expect, it } from "vitest";
import { getCurrentName, TIMEZONES } from "./timezones";

describe("TIMEZONES", () => {
  it("offers UTC and current city names, each once", () => {
    expect(TIMEZONES).toEqual(
      expect.arrayContaining(["UTC", "Europe/Kyiv", "America/New_York"]),
    );
    expect(TIMEZONES).not.toContain("Europe/Kiev");
    expect(new Set(TIMEZONES).size).toBe(TIMEZONES.length);
  });

  it("contains only timezones that dates can be shown in", () => {
    for (const timeZone of TIMEZONES) {
      expect(() => new Intl.DateTimeFormat("en", { timeZone })).not.toThrow();
    }
  });
});

describe("getCurrentName", () => {
  it("replaces an old name and keeps any other", () => {
    expect(getCurrentName("Europe/Kiev")).toBe("Europe/Kyiv");
    expect(getCurrentName("Europe/Paris")).toBe("Europe/Paris");
  });
});
