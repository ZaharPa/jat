import { describe, expect, it } from "vitest";
import {
  MAX_LENGTHS,
  NEW_COMPANY,
  parseApplication,
  parseApplicationDetails,
  toFormValues,
  type ApplicationField,
  type ApplicationFormValues,
} from "./application-input";

const companyId = "0b9f7c1e-5f0f-4a55-9a53-0c1f6f4f2a11";
const required = { companyId, jobTitle: "Developer", status: "SAVED" };

function parse(values: Partial<ApplicationFormValues>) {
  return parseApplication({
    newCompanyName: "",
    appliedOn: "",
    jobUrl: "",
    location: "",
    workArrangement: "",
    employmentType: "",
    salaryMin: "",
    salaryMax: "",
    salaryCurrency: "",
    salaryPeriod: "",
    responsibilities: "",
    requirements: "",
    jobDescription: "",
    ...required,
    ...values,
  });
}

const salary = { salaryCurrency: "EUR", salaryPeriod: "MONTH" };

describe("parseApplication", () => {
  it("turns empty optional fields into null", () => {
    expect(parse({ jobTitle: " Developer ", location: "  " })).toEqual({
      input: {
        company: { id: companyId },
        jobTitle: "Developer",
        status: "SAVED",
        jobUrl: null,
        jobDescription: null,
        responsibilities: null,
        requirements: null,
        location: null,
        workArrangement: null,
        employmentType: null,
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: null,
        salaryPeriod: null,
        appliedOn: null,
      },
    });
  });

  it("reads every field", () => {
    expect(
      parse({
        companyId: NEW_COMPANY,
        newCompanyName: " Acme ",
        status: "INTERVIEW",
        appliedOn: "2026-12-20",
        jobUrl: "acme.com/jobs/1",
        location: "Kyiv",
        workArrangement: "HYBRID",
        employmentType: "FULL_TIME",
        salaryMin: "1000",
        salaryMax: "2000",
        ...salary,
        responsibilities: "- Build",
        requirements: "- React\r\n- SQL",
        jobDescription: "One\r\nTwo",
      }).input,
    ).toEqual({
      company: { newName: "Acme" },
      jobTitle: "Developer",
      status: "INTERVIEW",
      appliedOn: new Date("2026-12-20T00:00:00Z"),
      jobUrl: "https://acme.com/jobs/1",
      location: "Kyiv",
      workArrangement: "HYBRID",
      employmentType: "FULL_TIME",
      salaryMin: "1000",
      salaryMax: "2000",
      ...salary,
      responsibilities: "- Build",
      requirements: "- React\n- SQL",
      jobDescription: "One\nTwo",
    });
  });

  it.each<[ApplicationField, Partial<ApplicationFormValues>]>([
    ["companyId", { companyId: "" }],
    ["newCompanyName", { companyId: NEW_COMPANY, newCompanyName: " " }],
    ["jobTitle", { jobTitle: " " }],
    ["status", { status: "" }],
    ["status", { status: "HIRED" }],
    ["status", { status: "toString" }],
    ["workArrangement", { workArrangement: "OFFICE" }],
    ["employmentType", { employmentType: "GIG" }],
    ["salaryPeriod", { salaryPeriod: "WEEK" }],
    ["salaryCurrency", { salaryCurrency: "XXX" }],
    ["jobUrl", { jobUrl: "javascript:alert(1)" }],
    ["jobTitle", { jobTitle: "a".repeat(MAX_LENGTHS.jobTitle + 1) }],
    // Short enough as typed, but too long once completed and encoded.
    ["jobUrl", { jobUrl: `acme.com/${"ї".repeat(1_000)}` }],
    ["appliedOn", { appliedOn: "2026-02-30" }],
    ["appliedOn", { appliedOn: "0026-02-20" }],
    ["appliedOn", { appliedOn: "yesterday" }],
  ])("refuses a wrong %s: %j", (field, values) => {
    expect(parse(values).error?.field).toBe(field);
  });

  describe("salary", () => {
    it.each<[ApplicationField, Partial<ApplicationFormValues>]>([
      ["salaryCurrency", { salaryMin: "1", salaryPeriod: "YEAR" }],
      ["salaryCurrency", { salaryMax: "1", salaryPeriod: "YEAR" }],
      ["salaryPeriod", { salaryMin: "1", salaryCurrency: "EUR" }],
      ["salaryPeriod", { salaryMax: "1", salaryCurrency: "EUR" }],
      ["salaryMax", { salaryMin: "1000", salaryMax: "999.99", ...salary }],
    ])("needs a better %s: %j", (field, values) => {
      expect(parse(values).error?.field).toBe(field);
    });

    it.each([
      { salaryMin: "1000", ...salary },
      { salaryMax: "1000", ...salary },
      { salaryMin: "1000", salaryMax: "1000", ...salary },
      // Compared as numbers, not text.
      { salaryMin: "900", salaryMax: "1000", ...salary },
    ])("accepts %j", (values) => {
      expect(parse(values).input).toMatchObject(values);
    });

    it.each([
      ["50000", "50000"],
      ["50 000", "50000"],
      ["1,250,000.50", "1250000.50"],
      ["15.5", "15.5"],
      ["15,50", "15.50"],
      ["9999999999.99", "9999999999.99"],
    ])("reads %s as %s", (typed, amount) => {
      expect(parse({ salaryMin: typed, ...salary }).input?.salaryMin).toBe(
        amount,
      );
    });

    it.each(["50.000", "50k", "-1", "1e5", "€500", "10000000000", "1.234"])(
      "refuses the amount %s",
      (typed) => {
        expect(parse({ salaryMin: typed, ...salary }).error?.field).toBe(
          "salaryMin",
        );
      },
    );
  });
});

describe("editing a saved application", () => {
  const empty = {
    companyId,
    jobTitle: "Developer",
    status: "INTERVIEW",
    jobUrl: null,
    jobDescription: null,
    responsibilities: null,
    requirements: null,
    location: null,
    workArrangement: null,
    employmentType: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: null,
    appliedOn: null,
  } as const;
  const full = {
    ...empty,
    jobUrl: "https://acme.com/jobs/1",
    jobDescription: "One\nTwo",
    responsibilities: "- Build",
    requirements: "- React\n- SQL",
    location: "Kyiv",
    workArrangement: "HYBRID",
    employmentType: "FULL_TIME",
    salaryMin: "0",
    salaryMax: "9999999999.99",
    salaryCurrency: "EUR",
    salaryPeriod: "MONTH",
    appliedOn: new Date("2026-12-20T00:00:00Z"),
  } as const;

  it.each([
    ["empty", empty],
    ["full", full],
  ])("changes nothing when an %s form is saved as it is", (_name, saved) => {
    const { input } = parseApplicationDetails(toFormValues(saved));
    const { companyId: id, status, ...details } = saved;
    expect({ ...input, status }).toEqual({
      ...details,
      status,
      company: { id },
    });
  });

  it("follows the rules for new applications but ignores the status", () => {
    const values = { ...toFormValues(full), status: "HIRED" };
    expect(parseApplicationDetails(values).input).not.toHaveProperty("status");
    expect(
      parseApplicationDetails({ ...values, salaryCurrency: "" }).error?.field,
    ).toBe("salaryCurrency");
  });
});
