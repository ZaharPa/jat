import type {
  ApplicationStatus,
  EmploymentType,
  PreferredView,
  SalaryPeriod,
  WorkArrangement,
} from "@/generated/prisma/enums";

// The choices in the application form, in the order they are shown.

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: "Saved",
  APPLIED: "Applied",
  SCREENING: "Screening",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export const WORK_ARRANGEMENT_LABELS: Record<WorkArrangement, string> = {
  ON_SITE: "On-site",
  HYBRID: "Hybrid",
  REMOTE: "Remote",
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  TEMPORARY: "Temporary",
  INTERNSHIP: "Internship",
};

export const SALARY_PERIOD_LABELS: Record<SalaryPeriod, string> = {
  HOUR: "Per hour",
  DAY: "Per day",
  MONTH: "Per month",
  YEAR: "Per year",
};

/** The ways to see the current applications. */
export const VIEW_LABELS: Record<PreferredView, string> = {
  TABLE: "Table",
  KANBAN: "Board",
};

/** Whether the status shows that the application was sent. */
export function isSubmittedStatus(status: ApplicationStatus): boolean {
  return status !== "SAVED" && status !== "WITHDRAWN";
}

/** Whether the status shows that the company answered. A rejection counts. */
export function isResponseStatus(status: ApplicationStatus): boolean {
  return isSubmittedStatus(status) && status !== "APPLIED";
}

/** Whether the application can still lead somewhere. */
export function isOngoingStatus(status: ApplicationStatus): boolean {
  return status !== "REJECTED" && status !== "WITHDRAWN";
}

/**
 * The currencies with their names, for the form. Call it on the server, because
 * browsers can name them differently.
 */
export function getCurrencyChoices(): { code: string; name: string }[] {
  const names = new Intl.DisplayNames("en", { type: "currency" });
  return CURRENCIES.map((code) => ({ code, name: names.of(code) ?? code }));
}

/** ISO 4217 codes of currencies in use. Intl's own list includes old ones. */
export const CURRENCIES: readonly string[] = (
  "AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL " +
  "BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP " +
  "DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG " +
  "HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD " +
  "KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK " +
  "MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR " +
  "RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL " +
  "THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST " +
  "XAF XCD XCG XOF XPF YER ZAR ZMW ZWG"
).split(" ");
