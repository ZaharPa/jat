const STYLES = {
  /** Such as Jan 4, 2027, 10:00 AM. */
  full: { dateStyle: "medium", timeStyle: "short" },
  /** Such as 10:00 AM. */
  time: { timeStyle: "short" },
  /** Such as Jan 4. */
  day: { month: "short", day: "numeric" },
} as const;

export type DateTimeStyle = keyof typeof STYLES;

/** Formats a moment in a timezone, as the date and time unless told otherwise. */
export function formatDateTime(
  date: Date,
  timezone: string,
  style: DateTimeStyle = "full",
): string {
  return new Intl.DateTimeFormat("en", {
    ...STYLES[style],
    timeZone: timezone,
  }).format(date);
}

/**
 * Formats a date without a time, such as a submission date. Prisma returns
 * these as midnight UTC, so any other timezone could show the day before.
 */
export function formatDateOnly(date: Date): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}
