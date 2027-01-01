import { expect, it } from "vitest";
import type { Activity } from "./dashboard";
import { groupByDay } from "./days";

const activity = (id: string, at: string): Activity => ({
  id,
  kind: "reminder",
  title: id,
  at: new Date(at),
  application: null,
});
const now = new Date("2026-12-30T20:00:00Z");

it("starts with today and shows seven days, also empty ones", () => {
  const days = groupByDay([], now, "UTC");
  expect(
    days.map(({ weekday, dayOfMonth }) => `${weekday} ${dayOfMonth}`),
  ).toEqual(["Wed 30", "Thu 31", "Fri 1", "Sat 2", "Sun 3", "Mon 4", "Tue 5"]);
});

it("puts activities under their day in the timezone", () => {
  const late = activity("late", "2026-12-31T23:30:00Z");
  const getDate = (timezone: string) =>
    groupByDay([late], now, timezone).find((day) => day.activities.length > 0)
      ?.date;
  expect(getDate("UTC")).toBe("2026-12-31");
  expect(getDate("Asia/Kathmandu")).toBe("2027-01-01");
});

it("adds the eighth day only when something is on it", () => {
  const days = groupByDay(
    [activity("last", "2027-01-06T19:00:00Z")],
    now,
    "UTC",
  );
  expect(days).toHaveLength(8);
  expect(days[7]).toMatchObject({ date: "2027-01-06", dayOfMonth: 6 });
});

it("does not skip or repeat a day when the clocks change", () => {
  const days = groupByDay([], new Date("2026-10-24T22:30:00Z"), "Europe/Kyiv");
  expect(days.map(({ dayOfMonth }) => dayOfMonth)).toEqual([
    25, 26, 27, 28, 29, 30, 31,
  ]);
});
