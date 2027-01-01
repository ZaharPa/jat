import type { Activity } from "./dashboard";

export type Day = {
  /** As YYYY-MM-DD. */
  date: string;
  dayOfMonth: number;
  /** Such as Mon. */
  weekday: string;
  activities: Activity[];
};

const DAY = 24 * 60 * 60 * 1000;

/**
 * Puts activities under their days in a timezone, starting with today. Seven
 * days are always there. An eighth, which the last of the 168 hours can reach,
 * only if it has any.
 */
export function groupByDay(
  activities: Activity[],
  now: Date,
  timezone: string,
): Day[] {
  // This locale writes a date as YYYY-MM-DD.
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: timezone });
  const today = Date.parse(format.format(now));
  const weekday = new Intl.DateTimeFormat("en", {
    weekday: "short",
    timeZone: "UTC",
  });

  return Array.from({ length: 8 }, (_, index) => {
    // Counted in UTC, where every day has 24 hours.
    const day = new Date(today + index * DAY);
    const date = day.toISOString().slice(0, 10);
    return {
      date,
      dayOfMonth: day.getUTCDate(),
      weekday: weekday.format(day),
      activities: activities.filter(({ at }) => format.format(at) === date),
    };
  }).filter(({ activities }, index) => index < 7 || activities.length > 0);
}
