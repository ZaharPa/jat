import type {
  ApplicationStatus,
  EmploymentType,
  SalaryPeriod,
  WorkArrangement,
} from "@/generated/prisma/enums";
import { MAX_LENGTHS as COMPANY_MAX_LENGTHS } from "@/lib/companies/company-input";
import { parseWebAddress } from "@/lib/validation/web-address";
import {
  CURRENCIES,
  EMPLOYMENT_TYPE_LABELS,
  SALARY_PERIOD_LABELS,
  STATUS_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "./options";

export type ApplicationInput = {
  /** One of the user's companies, or the name of a new one to create. */
  company: { id: string } | { newName: string };
  jobTitle: string;
  status: ApplicationStatus;
  jobUrl?: string | null;
  jobDescription?: string | null;
  location?: string | null;
  workArrangement?: WorkArrangement | null;
  employmentType?: EmploymentType | null;
  /** Amounts are text such as "1500.50", so no digits are lost. */
  salaryMin?: string | null;
  salaryMax?: string | null;
  salaryCurrency?: string | null;
  salaryPeriod?: SalaryPeriod | null;
  /** Midnight UTC on the day. */
  appliedOn?: Date | null;
};

/** The value of the company field for creating a company. */
export const NEW_COMPANY = "new";

/** The names of the form's fields. */
export const APPLICATION_FIELDS = [
  "companyId",
  "newCompanyName",
  "jobTitle",
  "status",
  "appliedOn",
  "jobUrl",
  "location",
  "workArrangement",
  "employmentType",
  "salaryMin",
  "salaryMax",
  "salaryCurrency",
  "salaryPeriod",
  "jobDescription",
] as const;

export type ApplicationField = (typeof APPLICATION_FIELDS)[number];

/** The form's fields as the user typed them. */
export type ApplicationFormValues = Record<ApplicationField, string>;

export const MAX_LENGTHS = {
  newCompanyName: COMPANY_MAX_LENGTHS.name,
  jobTitle: 200,
  jobUrl: 2_000,
  location: 200,
  jobDescription: 50_000,
} as const satisfies Partial<Record<ApplicationField, number>>;

export type FieldError = { field: ApplicationField; message: string };

type ParsedApplication =
  | { input: ApplicationInput; error?: undefined }
  | { input?: undefined; error: FieldError };

/** Checks and tidies a submitted form. Optional fields left empty become null. */
export function parseApplication(
  submitted: ApplicationFormValues,
): ParsedApplication {
  const values = { ...submitted };
  for (const field of APPLICATION_FIELDS) {
    // Browsers submit line breaks as two characters but count them as one.
    values[field] = values[field].replaceAll("\r\n", "\n").trim();
  }
  const fail = (field: ApplicationField, message: string) => ({
    error: { field, message },
  });

  const isNewCompany = values.companyId === NEW_COMPANY;
  if (!values.companyId) return fail("companyId", "Choose a company.");
  if (isNewCompany && !values.newCompanyName) {
    return fail("newCompanyName", "Enter the company's name.");
  }
  if (!values.jobTitle) return fail("jobTitle", "Enter the job title.");

  for (const field of Object.keys(MAX_LENGTHS) as (keyof typeof MAX_LENGTHS)[]) {
    if (field === "newCompanyName" && !isNewCompany) continue;
    if (values[field].length > MAX_LENGTHS[field]) {
      const max = MAX_LENGTHS[field].toLocaleString("en");
      return fail(field, `Shorten this to ${max} characters.`);
    }
  }

  const status = readOption(STATUS_LABELS, values.status);
  if (!status) {
    return fail("status", "Choose a status from the list.");
  }

  const appliedOn = values.appliedOn ? parseDateOnly(values.appliedOn) : null;
  if (values.appliedOn && !appliedOn) {
    return fail("appliedOn", "Enter a real date, or leave it empty.");
  }

  const jobUrl = values.jobUrl ? parseWebAddress(values.jobUrl) : null;
  if (values.jobUrl && !jobUrl) {
    return fail("jobUrl", "Enter a web address such as acme.com/jobs/1.");
  }

  const optionMessage = "Choose an option from the list.";
  const workArrangement = readOption(WORK_ARRANGEMENT_LABELS, values.workArrangement);
  if (workArrangement === undefined) {
    return fail("workArrangement", optionMessage);
  }
  const employmentType = readOption(EMPLOYMENT_TYPE_LABELS, values.employmentType);
  if (employmentType === undefined) {
    return fail("employmentType", optionMessage);
  }

  const salaryMin = values.salaryMin ? parseAmount(values.salaryMin) : null;
  const salaryMax = values.salaryMax ? parseAmount(values.salaryMax) : null;
  const amountMessage = "Enter an amount such as 50000 or 1500.50.";
  if (values.salaryMin && !salaryMin) return fail("salaryMin", amountMessage);
  if (values.salaryMax && !salaryMax) return fail("salaryMax", amountMessage);
  if (salaryMin && salaryMax && Number(salaryMax) < Number(salaryMin)) {
    return fail("salaryMax", "Enter a maximum that is at least the minimum.");
  }

  const { salaryCurrency } = values;
  const hasAmount = salaryMin !== null || salaryMax !== null;
  if (salaryCurrency ? !CURRENCIES.includes(salaryCurrency) : hasAmount) {
    return fail("salaryCurrency", "Choose the salary's currency.");
  }
  const salaryPeriod = readOption(SALARY_PERIOD_LABELS, values.salaryPeriod);
  if (salaryPeriod === undefined) {
    return fail("salaryPeriod", optionMessage);
  }
  if (!salaryPeriod && hasAmount) {
    return fail("salaryPeriod", "Choose what period the salary is for.");
  }

  return {
    input: {
      company: isNewCompany
        ? { newName: values.newCompanyName }
        : { id: values.companyId },
      jobTitle: values.jobTitle,
      status,
      jobUrl,
      jobDescription: values.jobDescription || null,
      location: values.location || null,
      workArrangement,
      employmentType,
      salaryMin,
      salaryMax,
      salaryCurrency: salaryCurrency || null,
      salaryPeriod,
      appliedOn,
    },
  };
}

/** Returns null if nothing is chosen and undefined if there is no such option. */
function readOption<T extends string>(
  labels: Record<T, string>,
  value: string,
): T | null | undefined {
  if (!value) return null;
  return Object.hasOwn(labels, value) ? (value as T) : undefined;
}

/** Reads the YYYY-MM-DD that date inputs submit. Returns null if it is no date. */
function parseDateOnly(value: string): Date | null {
  // Years before 1900 are slips, such as typing 26 for 2026.
  if (!/^(19|[2-9]\d)\d\d-\d\d-\d\d$/.test(value)) return null;

  const date = new Date(`${value}T00:00:00Z`);
  // February 30 becomes March 2 in some engines and invalid in others.
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().startsWith(value) ? date : null;
}

/**
 * Returns an amount as plain digits, such as "50000.5", or null. Accepts spaces
 * or commas between thousands and a point or comma before cents. Refuses
 * 50.000, which can mean fifty thousand or fifty.
 */
function parseAmount(value: string): string | null {
  const compact = value.replace(/\s/g, "");
  const plain = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(compact)
    ? compact.replaceAll(",", "")
    : compact.replace(",", ".");
  // The database keeps 10 digits before the point and 2 after it.
  return /^\d{1,10}(\.\d{1,2})?$/.test(plain) ? plain : null;
}
