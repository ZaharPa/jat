import { describe, expect, it } from "vitest";
import {
  formatDuration,
  getMeetingUrl,
  parseInterview,
  toFormValues,
  type InterviewFormValues,
} from "./interview-input";

const valid: InterviewFormValues = {
  type: "TECHNICAL",
  typeDescription: "",
  scheduledAt: "2026-07-20T10:15",
  durationMinutes: "",
  location: "",
  outcome: "PENDING",
};
const parse = (
  changes: Partial<InterviewFormValues>,
  timezone = "Europe/Kyiv",
) => parseInterview({ ...valid, ...changes }, timezone);

describe("parseInterview", () => {
  it("needs only a type, a time and an outcome", () => {
    expect(parse({})).toEqual({
      input: {
        type: "TECHNICAL",
        typeDescription: null,
        scheduledAt: new Date("2026-07-20T07:15:00Z"),
        durationMinutes: null,
        location: null,
        outcome: "PENDING",
      },
    });
  });

  it("reads the time in the timezone", () => {
    expect(parse({}, "America/New_York").input?.scheduledAt).toEqual(
      new Date("2026-07-20T14:15:00Z"),
    );
  });

  it("tidies the optional fields", () => {
    expect(
      parse({ durationMinutes: " 90 ", location: " Room\0 4 " }).input,
    ).toMatchObject({ durationMinutes: 90, location: "Room 4" });
  });

  it("keeps a description only for the type Other", () => {
    const typeDescription = " System design ";
    expect(parse({ type: "OTHER", typeDescription }).input).toMatchObject({
      type: "OTHER",
      typeDescription: "System design",
    });
    expect(parse({ type: "OTHER" }).input?.typeDescription).toBeNull();
    expect(parse({ typeDescription }).input?.typeDescription).toBeNull();
    // A description that is not kept cannot be too long.
    expect(parse({ typeDescription: "a".repeat(201) }).error).toBeUndefined();
  });

  it.each<[Partial<InterviewFormValues>, string]>([
    [{ type: "" }, "Choose a type."],
    [{ type: "toString" }, "Choose a type."],
    [
      { type: "OTHER", typeDescription: "a".repeat(201) },
      "Shorten this to 200 characters.",
    ],
    [{ location: "a".repeat(2_001) }, "Shorten this to 2,000 characters."],
    [{ scheduledAt: "" }, "Enter a date and time."],
    [{ scheduledAt: "2026-02-30T10:00" }, "Enter a real date and time."],
    // Clocks in Kyiv go from 03:00 to 04:00 on this day.
    [{ scheduledAt: "2026-03-29T03:30" }, "some times are skipped"],
    [{ outcome: "" }, "Choose an outcome."],
    [{ outcome: "LATE" }, "Choose an outcome."],
  ])("refuses %j", (changes, message) => {
    const { error } = parse(changes);
    expect(error?.message).toContain(message);
    expect(Object.keys(changes)).toContain(error?.field);
  });

  it("refuses a time that is too late to store", () => {
    const scheduledAt = "9999-12-31T23:00";
    expect(parse({ scheduledAt }, "UTC").error).toBeUndefined();
    expect(parse({ scheduledAt }, "America/New_York").error?.field).toBe(
      "scheduledAt",
    );
  });

  it("accepts whole minutes up to a day", () => {
    for (const durationMinutes of ["1", "045", "1440"]) {
      expect(parse({ durationMinutes }).input?.durationMinutes).toBe(
        Number(durationMinutes),
      );
    }
    for (const durationMinutes of ["0", "1441", "-5", "1.5", "1e2", "1 hour"]) {
      expect(parse({ durationMinutes }).error?.field).toBe("durationMinutes");
    }
  });
});

describe("toFormValues", () => {
  it("fills in what parseInterview reads back", () => {
    const input = {
      type: "OTHER",
      typeDescription: "System design",
      scheduledAt: new Date("2026-12-31T23:30:00Z"),
      durationMinutes: 45,
      location: "Room 4",
      outcome: "PASSED",
    } as const;
    const values = toFormValues(input, "Asia/Kathmandu");

    expect(values.scheduledAt).toBe("2027-01-01T05:15");
    expect(parseInterview(values, "Asia/Kathmandu")).toEqual({ input });
  });

  it("starts a new interview as Pending, with nothing else chosen", () => {
    expect(toFormValues(undefined, "UTC")).toEqual({
      type: "",
      typeDescription: "",
      scheduledAt: "",
      durationMinutes: "",
      location: "",
      outcome: "PENDING",
    });
  });
});

it.each([
  [45, "45 min"],
  [60, "1 h"],
  [90, "1 h 30 min"],
])("formats %i minutes as %s", (minutes, expected) => {
  expect(formatDuration(minutes)).toBe(expected);
});

describe("getMeetingUrl", () => {
  it.each([
    ["https://zoom.us/j/123?pwd=a", "https://zoom.us/j/123?pwd=a"],
    ["meet.google.com/abc-defg", "https://meet.google.com/abc-defg"],
  ])("makes a link of %s", (location, expected) => {
    expect(getMeetingUrl(location)).toBe(expected);
  });

  it.each([
    "12 Main St., Kyiv",
    "St.Petersburg",
    "Room 4/B",
    "javascript:alert(1)",
    "javascript://zoom.us/%0aalert(1)",
    "https://zoom.us/j/1 code 5",
  ])("leaves %s as text", (location) => {
    expect(getMeetingUrl(location)).toBeNull();
  });
});
