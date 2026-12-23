/** Formats a moment as the date and time in a timezone. */
export function formatDateTime(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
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
