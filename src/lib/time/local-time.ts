// Converts between moments and the date and time on a clock in a timezone.

const DAY = 24 * 60 * 60 * 1000;

export function isTimezone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return name !== "";
  } catch {
    return false;
  }
}

/**
 * The clock's date and time at a moment, as if the clock showed UTC. For 10:00
 * in Kyiv this is 10:00 UTC on the same day.
 */
function getClockTime(moment: number, timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(moment);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
}

/** The date in a timezone as YYYY-MM-DD, which date inputs use. */
export function getLocalDate(moment: Date, timezone: string): string {
  return getLocalDateTime(moment, timezone).slice(0, 10);
}

/**
 * The date and time in a timezone as YYYY-MM-DDTHH:mm, which datetime-local
 * inputs use. parseLocalDateTime() reads it back.
 */
export function getLocalDateTime(moment: Date, timezone: string): string {
  return new Date(getClockTime(moment.getTime(), timezone))
    .toISOString()
    .slice(0, 16);
}

/**
 * Reads the YYYY-MM-DDTHH:mm that datetime-local inputs submit, as a time in a
 * timezone. Returns null if there is no such time, such as one skipped when
 * clocks go forward. A time that happens twice when they go back is the first.
 */
export function parseLocalDateTime(
  value: string,
  timezone: string,
): Date | null {
  // Years before 1900 are slips, such as typing 26 for 2026.
  if (!/^(19|[2-9]\d)\d\d-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null;

  const clockTime = new Date(`${value}Z`).getTime();
  if (Number.isNaN(clockTime)) return null;
  // February 30 becomes March 2 in some engines and invalid in others.
  if (!new Date(clockTime).toISOString().startsWith(value)) return null;

  // The offsets a day before and after differ if clocks change in between.
  const moments = [clockTime - DAY, clockTime + DAY]
    .map((nearby) => clockTime - (getClockTime(nearby, timezone) - nearby))
    .filter((moment) => getClockTime(moment, timezone) === clockTime);
  return moments.length > 0 ? new Date(Math.min(...moments)) : null;
}
