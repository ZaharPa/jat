import type { SalaryPeriod } from "@/generated/prisma/enums";
import { SALARY_PERIOD_LABELS } from "./options";

type Salary = {
  salaryMin: { toString(): string } | null;
  salaryMax: { toString(): string } | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
};

/**
 * Describes a salary, such as "€1,000 to €2,000 per month", or returns null if
 * nothing is set. The currency and period can be set without an amount.
 */
export function formatSalary(salary: Salary): string | null {
  const currency = salary.salaryCurrency;
  const min = formatAmount(salary.salaryMin, currency);
  const max = formatAmount(salary.salaryMax, currency);
  const period =
    salary.salaryPeriod && SALARY_PERIOD_LABELS[salary.salaryPeriod].toLowerCase();

  let amount = currency;
  if (min && max) amount = min === max ? min : `${min} to ${max}`;
  else if (min) amount = `From ${min}`;
  else if (max) amount = `Up to ${max}`;

  return [amount, period].filter(Boolean).join(" ") || null;
}

function formatAmount(
  amount: Salary["salaryMin"],
  currency: string | null,
): string | null {
  if (amount === null || currency === null) return null;
  // Two decimals for every currency, because that is what the database keeps.
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    trailingZeroDisplay: "stripIfInteger",
  }).format(Number(amount));
}
