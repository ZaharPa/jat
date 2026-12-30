// The period of the dashboard's statistics is kept in the page's address.

export const PERIODS = {
  "7": { label: "7 days", days: 7 },
  "30": { label: "30 days", days: 30 },
  "90": { label: "90 days", days: 90 },
  all: { label: "All time", days: null },
} as const;

export type Period = keyof typeof PERIODS;

export const DEFAULT_PERIOD: Period = "30";

/** Reads the address. Anything unknown in it counts as not set. */
export function parsePeriod(value: string | string[] | undefined): Period {
  const period = Array.isArray(value) ? value[0] : value;
  return period !== undefined && Object.hasOwn(PERIODS, period)
    ? (period as Period)
    : DEFAULT_PERIOD;
}

export function getDashboardHref(period: Period): string {
  return period === DEFAULT_PERIOD
    ? "/dashboard"
    : `/dashboard?period=${period}`;
}
