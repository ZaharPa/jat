import type {
  EmploymentType,
  SalaryPeriod,
} from "@/generated/prisma/enums";
import { MAX_LENGTHS } from "@/lib/applications/application-input";
import { CURRENCIES } from "@/lib/applications/options";
import { readPageText } from "@/lib/web-page/page-text";
import type { Suggestion, Suggestions } from "./suggestions";

/**
 * What a page says about its job in the standard form for search engines:
 * https://schema.org/JobPosting. The site wrote it, not AI.
 */
export type JobPosting = { suggestions: Suggestions; description: string };

type Fields = Record<string, unknown>;

const EMPLOYMENT_TYPES: Record<string, EmploymentType> = {
  FULL_TIME: "FULL_TIME",
  PART_TIME: "PART_TIME",
  CONTRACTOR: "CONTRACT",
  CONTRACT: "CONTRACT",
  TEMPORARY: "TEMPORARY",
  INTERN: "INTERNSHIP",
  INTERNSHIP: "INTERNSHIP",
};
const SALARY_PERIODS: Record<string, SalaryPeriod> = {
  HOUR: "HOUR",
  DAY: "DAY",
  MONTH: "MONTH",
  YEAR: "YEAR",
};

const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const toList = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [value];

/**
 * Finds the job in a page's structured data. Returns null without one, or with
 * several, because then the page is a list and any choice would be a guess.
 */
export function readJobPosting(structuredData: string[]): JobPosting | null {
  const postings = structuredData.flatMap(findPostings);
  if (postings.length !== 1) return null;

  const [posting] = postings;
  const types = toList(posting.employmentType).map(
    (type) => EMPLOYMENT_TYPES[toCode(type)],
  );
  const employmentType = types.length === 1 ? types[0] : undefined;
  const isRemote = toCode(posting.jobLocationType) === "TELECOMMUTE";
  const suggestions: Suggestions = {
    jobTitle: suggest(readText(posting.title), "jobTitle"),
    newCompanyName: suggest(readName(posting.hiringOrganization), "newCompanyName"),
    location: suggest(readLocation(posting.jobLocation), "location"),
    workArrangement: isRemote ? { value: "REMOTE", source: "vacancy" } : undefined,
    employmentType: employmentType && { value: employmentType, source: "vacancy" },
    ...readSalary(posting.baseSalary),
  };
  return {
    suggestions: Object.fromEntries(
      Object.entries(suggestions).filter(([, suggestion]) => suggestion),
    ),
    description: readText(posting.description),
  };
}

function findPostings(json: string): Fields[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    // The page's own mistake. Its text can still be read.
    return [];
  }
  return toList(data)
    .flatMap((item) => (isObject(item) && "@graph" in item ? toList(item["@graph"]) : item))
    .filter(isObject)
    .filter((item) => toList(item["@type"]).includes("JobPosting"));
}

const toCode = (value: unknown) =>
  typeof value === "string" ? value.trim().toUpperCase().replace(/[\s-]/g, "_") : "";

/** Text that may contain HTML, which many sites also escape once more. */
function readText(value: unknown): string {
  if (typeof value !== "string") return "";
  const text = readPageText(value)?.text ?? "";
  return /<\/?(p|br|li|ul|div|strong|b)\b/i.test(text)
    ? (readPageText(text)?.text ?? "")
    : text;
}

const readName = (value: unknown) =>
  readText(isObject(value) ? value.name : value);

/** Such as "Kyiv, Ukraine", or several with semicolons between them. */
function readLocation(value: unknown): string {
  const places = toList(value).map((place) => {
    const address = isObject(place) ? place.address : place;
    if (!isObject(address)) return readText(address);
    const { addressLocality, addressRegion, addressCountry } = address;
    const parts = [addressLocality, addressRegion, addressCountry].map(readName);
    return [...new Set(parts.filter(Boolean))].join(", ");
  });
  return [...new Set(places.filter(Boolean))].join("; ");
}

function suggest(
  text: string,
  field: "jobTitle" | "newCompanyName" | "location",
): Suggestion | undefined {
  const value = text.replaceAll("\0", "").replace(/\s+/g, " ").trim();
  if (!value || value.length > MAX_LENGTHS[field]) return undefined;
  return { value, source: "vacancy" };
}

function readSalary(salary: unknown): Suggestions {
  if (!isObject(salary)) return {};
  const amounts = isObject(salary.value) ? salary.value : { value: salary.value };
  const unit = toCode(amounts.unitText ?? salary.unitText);
  // Such as a week, which JAT does not have.
  if (unit && !SALARY_PERIODS[unit]) return {};

  const min = readAmount(amounts.minValue ?? amounts.value);
  const max = readAmount(amounts.maxValue ?? amounts.value);
  if (!min && !max) return {};
  if (min && max && min > max) return {};
  const currency = toCode(salary.currency ?? amounts.currency);

  const give = (value: string | undefined): Suggestion | undefined =>
    value ? { value, source: "vacancy" } : undefined;
  return {
    salaryMin: give(min?.toString()),
    salaryMax: give(max?.toString()),
    salaryCurrency: give(CURRENCIES.includes(currency) ? currency : undefined),
    salaryPeriod: give(SALARY_PERIODS[unit]),
  };
}

/** Sites write 0 when they do not say the salary. */
function readAmount(value: unknown): number | undefined {
  const amount =
    typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim())
      ? Number(value)
      : value;
  if (typeof amount !== "number" || !(amount > 0) || amount >= 1e10) return undefined;
  return Number(amount.toFixed(2)) === amount ? amount : undefined;
}
