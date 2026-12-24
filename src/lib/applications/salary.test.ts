import { expect, it } from "vitest";
import { formatSalary } from "./salary";

const none = {
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: null,
  salaryPeriod: null,
};
const monthly = {
  ...none,
  salaryCurrency: "EUR",
  salaryPeriod: "MONTH",
} as const;

it.each([
  ["€1,000 to €2,500.50 per month", { ...monthly, salaryMin: "1000", salaryMax: "2500.5" }],
  ["€1,000 per month", { ...monthly, salaryMin: "1000", salaryMax: "1000" }],
  ["From €1,000 per month", { ...monthly, salaryMin: "1000" }],
  ["Up to €9,999,999,999.99 per month", { ...monthly, salaryMax: "9999999999.99" }],
  // Zero is an amount, and yen amounts can have saved decimals.
  ["From €0 per month", { ...monthly, salaryMin: "0" }],
  ["From ¥1,500.50 per month", { ...monthly, salaryCurrency: "JPY", salaryMin: "1500.5" }],
  ["EUR per month", monthly],
  ["EUR", { ...monthly, salaryPeriod: null }],
  ["per month", { ...monthly, salaryCurrency: null }],
  [null, none],
])("describes a salary as %s", (text, salary) => {
  expect(formatSalary(salary)).toBe(text);
});
