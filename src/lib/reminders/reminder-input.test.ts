import { describe, expect, it } from "vitest";
import {
  parseReminder,
  toFormValues,
  type ReminderFormValues,
} from "./reminder-input";

const valid: ReminderFormValues = {
  text: "Call Anna",
  dueAt: "",
  applicationId: "",
};
const parse = (
  changes: Partial<ReminderFormValues>,
  timezone = "Europe/Kyiv",
) => parseReminder({ ...valid, ...changes }, timezone);

describe("parseReminder", () => {
  it("needs only a text, which it tidies", () => {
    expect(parse({ text: " Call\0 Anna " })).toEqual({
      input: { text: "Call Anna", dueAt: null, applicationId: null },
    });
    expect(parse({ text: "a".repeat(500) }).error).toBeUndefined();
  });

  it("reads the deadline in the timezone", () => {
    const dueAt = "2026-07-20T10:15";
    expect(parse({ dueAt }).input?.dueAt).toEqual(
      new Date("2026-07-20T07:15:00Z"),
    );
    expect(parse({ dueAt }, "America/New_York").input?.dueAt).toEqual(
      new Date("2026-07-20T14:15:00Z"),
    );
  });

  it.each<[Partial<ReminderFormValues>, string]>([
    [{ text: " \0 " }, "Enter what to remember."],
    [{ text: "a".repeat(501) }, "Shorten this to 500 characters."],
    [{ dueAt: "2026-07-20" }, "Enter a real date and time."],
    // Clocks in Kyiv go from 03:00 to 04:00 on this day.
    [{ dueAt: "2026-03-29T03:30" }, "some times are skipped"],
  ])("refuses %j", (changes, message) => {
    const { error } = parse(changes);
    expect(error?.message).toContain(message);
    expect(Object.keys(changes)).toContain(error?.field);
  });

  it("refuses a deadline that is too late to store", () => {
    const dueAt = "9999-12-31T23:00";
    expect(parse({ dueAt }, "UTC").error).toBeUndefined();
    expect(parse({ dueAt }, "America/New_York").error?.field).toBe("dueAt");
  });
});

it("fills in the form with what parseReminder reads back", () => {
  const input = {
    text: "Call Anna",
    dueAt: new Date("2026-12-31T23:30:00Z"),
    applicationId: "some-id",
  };
  const values = toFormValues(input, "Asia/Kathmandu");

  expect(values.dueAt).toBe("2027-01-01T05:15");
  expect(parseReminder(values, "Asia/Kathmandu")).toEqual({ input });
  expect(toFormValues(undefined, "UTC")).toEqual({
    text: "",
    dueAt: "",
    applicationId: "",
  });
});
