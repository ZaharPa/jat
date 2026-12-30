import { expect, it } from "vitest";
import { ApplicationStatus } from "@/generated/prisma/enums";
import { CURRENCIES, isResponseStatus, isSubmittedStatus } from "./options";

it("counts every status except Saved and Withdrawn as submitted", () => {
  expect(Object.values(ApplicationStatus).filter(isSubmittedStatus)).toEqual([
    "APPLIED",
    "SCREENING",
    "INTERVIEW",
    "OFFER",
    "REJECTED",
  ]);
});

it("counts every status after Applied, except Withdrawn, as a response", () => {
  expect(Object.values(ApplicationStatus).filter(isResponseStatus)).toEqual([
    "SCREENING",
    "INTERVIEW",
    "OFFER",
    "REJECTED",
  ]);
});

it("lists each currency once, as a three-letter code", () => {
  expect(new Set(CURRENCIES).size).toBe(CURRENCIES.length);
  expect(CURRENCIES.filter((code) => !/^[A-Z]{3}$/.test(code))).toEqual([]);
});
