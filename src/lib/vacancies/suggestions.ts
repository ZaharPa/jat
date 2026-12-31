import {
  MAX_LENGTHS,
  readOption,
  type ApplicationField,
} from "@/lib/applications/application-input";
import {
  CURRENCIES,
  EMPLOYMENT_TYPE_LABELS,
  SALARY_PERIOD_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "@/lib/applications/options";
import { findQuote } from "./find-quote";
import { hasAmount, namesCurrency } from "./salary-evidence";

/** A value for a field of the application form, for the user to check. */
export type Suggestion = {
  value: string;
  /**
   * Whether the vacancy itself has the value, AI chose or shortened it, or it is
   * the link that the user gave.
   */
  source: "vacancy" | "ai" | "user";
  /** The vacancy's words that the value is based on, if they say more. */
  quote?: string;
};

/** The company's name is in newCompanyName. */
export type Suggestions = Partial<Record<ApplicationField, Suggestion>>;

const MAX_LIST_ITEMS = 6;
const MAX_LIST_ITEM_LENGTH = 300;

type Fields = Record<string, unknown>;

export const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Turns AI's answer into suggestions. Keeps only what the vacancy can prove:
 * AI must quote it, and the quote must be in the text. Returns null if the
 * answer has the wrong shape. The vacancy must be in NFC form.
 */
export function readSuggestions(
  answer: unknown,
  vacancy: string,
): Suggestions | null {
  if (!isObject(answer)) return null;
  const { salary, salaryCurrency, responsibilities, requirements } = answer;
  if (!isObject(salary) || !isObject(salaryCurrency)) return null;
  if (!Array.isArray(responsibilities) || !Array.isArray(requirements)) {
    return null;
  }

  const find = (quote: unknown) =>
    typeof quote === "string" ? findQuote(vacancy, quote.normalize("NFC")) : null;

  const copy = (
    value: unknown,
    field: "jobTitle" | "newCompanyName" | "location",
  ): Suggestion | undefined => {
    const found = find(value)?.replace(/\s+/g, " ");
    if (!found || found.length > MAX_LENGTHS[field]) return undefined;
    return { value: found, source: "vacancy" };
  };

  const choose = (
    choice: unknown,
    labels: Record<string, string>,
  ): Suggestion | undefined => {
    if (!isObject(choice) || typeof choice.value !== "string") return undefined;
    const value = readOption(labels, choice.value);
    const quote = find(choice.quote);
    return value && quote ? { value, source: "ai", quote } : undefined;
  };

  const shorten = (
    items: unknown[],
    field: "responsibilities" | "requirements",
  ): Suggestion | undefined => {
    const lines = items
      .filter(isObject)
      .filter(({ quote }) => find(quote))
      .map(({ text }) =>
        typeof text === "string"
          ? text.replaceAll("\0", "").replace(/\s+/g, " ").replace(/^ ?[-•*] /, "").trim()
          : "",
      )
      .filter((text) => text && text.length <= MAX_LIST_ITEM_LENGTH)
      .slice(0, MAX_LIST_ITEMS)
      .map((text) => `- ${text}`);
    const value = lines.join("\n");
    if (!value || value.length > MAX_LENGTHS[field]) return undefined;
    return { value, source: "ai" };
  };

  const suggestions: Suggestions = {
    jobTitle: copy(answer.jobTitle, "jobTitle"),
    newCompanyName: copy(answer.company, "newCompanyName"),
    location: copy(answer.location, "location"),
    workArrangement: choose(answer.workArrangement, WORK_ARRANGEMENT_LABELS),
    employmentType: choose(answer.employmentType, EMPLOYMENT_TYPE_LABELS),
    ...readSalary(salary, find(salary.quote)),
    responsibilities: shorten(responsibilities, "responsibilities"),
    requirements: shorten(requirements, "requirements"),
  };

  // A currency or period without an amount says nothing.
  if (suggestions.salaryMin || suggestions.salaryMax) {
    suggestions.salaryPeriod = choose(answer.salaryPeriod, SALARY_PERIOD_LABELS);

    const { value: code } = salaryCurrency;
    const quote = find(salaryCurrency.quote);
    if (
      typeof code === "string" &&
      CURRENCIES.includes(code) &&
      quote &&
      namesCurrency(quote, code)
    ) {
      suggestions.salaryCurrency = { value: code, source: "ai", quote };
    }
  }
  return Object.fromEntries(
    Object.entries(suggestions).filter(([, suggestion]) => suggestion),
  );
}

function readSalary({ min, max }: Fields, quote: string | null): Suggestions {
  if (!quote) return {};
  const read = (amount: unknown): Suggestion | undefined => {
    if (typeof amount !== "number" || amount <= 0) return undefined;
    // The form takes up to 10 digits before the point and 2 after it.
    if (amount >= 1e10 || Number(amount.toFixed(2)) !== amount) return undefined;
    if (!hasAmount(quote, amount)) return undefined;
    return { value: String(amount), source: "vacancy", quote };
  };
  const salaryMin = read(min);
  const salaryMax = read(max);
  // Mixed up, so neither can be trusted.
  if (salaryMin && salaryMax && Number(min) > Number(max)) return {};
  return { salaryMin, salaryMax };
}
