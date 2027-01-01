import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDateOnly, formatDateTime } from "./format";

// Some Node.js versions put a narrow no-break space before AM and PM.
const plain = (text: string) => text.replace(/\s/g, " ");

describe("formatDateTime", () => {
  it.each([
    ["Europe/Kyiv", "Jan 11, 2026, 1:30 AM"],
    ["America/New_York", "Jan 10, 2026, 6:30 PM"],
    ["UTC", "Jan 10, 2026, 11:30 PM"],
  ])("shows the same moment in %s", (timezone, expected) => {
    const moment = new Date("2026-01-10T23:30:00Z");
    expect(plain(formatDateTime(moment, timezone))).toBe(expected);
  });

  it.each([
    // Kyiv's clocks go from 3:00 to 4:00 on March 29, 2026...
    ["2026-03-29T00:59:00Z", "Mar 29, 2026, 2:59 AM"],
    ["2026-03-29T01:00:00Z", "Mar 29, 2026, 4:00 AM"],
    // ...and from 4:00 back to 3:00 on October 25.
    ["2026-10-25T00:59:00Z", "Oct 25, 2026, 3:59 AM"],
    ["2026-10-25T01:00:00Z", "Oct 25, 2026, 3:00 AM"],
  ])("follows a daylight saving change at %s", (moment, expected) => {
    expect(plain(formatDateTime(new Date(moment), "Europe/Kyiv"))).toBe(
      expected,
    );
  });

  it("can show only the time or only the day", () => {
    const moment = new Date("2026-01-10T23:30:00Z");
    const show = (style: "time" | "day") =>
      plain(formatDateTime(moment, "Europe/Kyiv", style));
    expect(show("time")).toBe("1:30 AM");
    expect(show("day")).toBe("Jan 11");
  });
});

describe("formatDateOnly", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["America/Los_Angeles", "Pacific/Kiritimati"])(
    "keeps the day when the computer is in %s",
    (computerTimezone) => {
      vi.stubEnv("TZ", computerTimezone);
      expect(new Date().getTimezoneOffset()).not.toBe(0);

      expect(formatDateOnly(new Date("2026-03-29"))).toBe("Mar 29, 2026");
    },
  );
});
