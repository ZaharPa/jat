import { describe, expect, it } from "vitest";
import {
  parseAssessment,
  toFormValues,
  type AssessmentFormValues,
} from "./assessment-input";

const valid: AssessmentFormValues = {
  type: "CODING_TEST",
  typeDescription: "",
  deadline: "",
  status: "PENDING",
};
const parse = (
  changes: Partial<AssessmentFormValues>,
  timezone = "Europe/Kyiv",
) => parseAssessment({ ...valid, ...changes }, timezone);

describe("parseAssessment", () => {
  it("needs only a type and a status", () => {
    expect(parse({})).toEqual({
      input: {
        type: "CODING_TEST",
        typeDescription: null,
        deadline: null,
        status: "PENDING",
      },
    });
  });

  it("reads the deadline in the timezone", () => {
    const deadline = "2026-07-20T10:15";
    expect(parse({ deadline }).input?.deadline).toEqual(
      new Date("2026-07-20T07:15:00Z"),
    );
    expect(parse({ deadline }, "America/New_York").input?.deadline).toEqual(
      new Date("2026-07-20T14:15:00Z"),
    );
  });

  it("keeps a description only for the type Other", () => {
    const typeDescription = " Language\0 test ";
    expect(parse({ type: "OTHER", typeDescription }).input).toMatchObject({
      type: "OTHER",
      typeDescription: "Language test",
    });
    expect(parse({ type: "OTHER" }).input?.typeDescription).toBeNull();
    expect(parse({ typeDescription }).input?.typeDescription).toBeNull();
    // A description that is not kept cannot be too long.
    expect(parse({ typeDescription: "a".repeat(201) }).error).toBeUndefined();
  });

  it.each<[Partial<AssessmentFormValues>, string]>([
    [{ type: "" }, "Choose a type."],
    [{ type: "toString" }, "Choose a type."],
    [
      { type: "OTHER", typeDescription: "a".repeat(201) },
      "Shorten this to 200 characters.",
    ],
    [{ deadline: "2026-07-20" }, "Enter a real date and time."],
    [{ deadline: "2026-02-30T10:00" }, "Enter a real date and time."],
    // Clocks in Kyiv go from 03:00 to 04:00 on this day.
    [{ deadline: "2026-03-29T03:30" }, "some times are skipped"],
    [{ status: "" }, "Choose a status."],
    // Only interviews can be cancelled.
    [{ status: "CANCELLED" }, "Choose a status."],
  ])("refuses %j", (changes, message) => {
    const { error } = parse(changes);
    expect(error?.message).toContain(message);
    expect(Object.keys(changes)).toContain(error?.field);
  });

  it("refuses a deadline that is too late to store", () => {
    const deadline = "9999-12-31T23:00";
    expect(parse({ deadline }, "UTC").error).toBeUndefined();
    expect(parse({ deadline }, "America/New_York").error?.field).toBe(
      "deadline",
    );
  });
});

describe("toFormValues", () => {
  it("fills in what parseAssessment reads back", () => {
    const input = {
      type: "OTHER",
      typeDescription: "Language test",
      deadline: new Date("2026-12-31T23:30:00Z"),
      status: "PASSED",
    } as const;
    const values = toFormValues(input, "Asia/Kathmandu");

    expect(values.deadline).toBe("2027-01-01T05:15");
    expect(parseAssessment(values, "Asia/Kathmandu")).toEqual({ input });

    const undated = { ...input, deadline: null };
    expect(parseAssessment(toFormValues(undated, "UTC"), "UTC")).toEqual({
      input: undated,
    });
  });

  it("starts a new assessment as Pending, with nothing else chosen", () => {
    expect(toFormValues(undefined, "UTC")).toEqual({
      type: "",
      typeDescription: "",
      deadline: "",
      status: "PENDING",
    });
  });
});
