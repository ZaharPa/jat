import { expect, it } from "vitest";
import { describeResult } from "./describe-result";

const none = {
  applications: 0,
  companies: 0,
  contacts: 0,
  interviews: 0,
  assessments: 0,
  notes: 0,
  practiceSets: 0,
  links: 0,
  reminders: 0,
};

it("names what was added", () => {
  const added = { ...none, applications: 1_200, companies: 1, notes: 2 };
  expect(describeResult({ added, leftOut: 0 })).toBe(
    "Added 1,200 applications, 1 company, and 2 notes.",
  );
});

it("says why nothing was added", () => {
  expect(describeResult({ added: none, leftOut: 0 })).toBe(
    "Nothing was added, because you already have everything in this file.",
  );
  expect(describeResult({ added: none, leftOut: 1 })).toMatch(
    /^Nothing was added\. 1 record was left out, because the application is archived/,
  );
});
