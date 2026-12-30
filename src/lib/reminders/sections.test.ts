import { describe, expect, it } from "vitest";
import { getSection, groupReminders } from "./sections";

const now = new Date("2026-07-20T10:00:00Z");
const before = new Date("2026-07-20T09:59:59Z");
const after = new Date("2026-07-20T10:00:01Z");

describe("getSection", () => {
  it.each([
    [after, null, "upcoming"],
    [now, null, "overdue"],
    [before, null, "overdue"],
    [null, null, "no-deadline"],
    // Completing wins over any deadline.
    [after, before, "completed"],
    [before, before, "completed"],
    [null, before, "completed"],
  ])("due %s and completed %s is %s", (dueAt, completedAt, section) => {
    expect(getSection({ dueAt, completedAt }, now)).toBe(section);
  });
});

describe("groupReminders", () => {
  it("orders each section and keeps the empty ones", () => {
    const day = (n: number) => new Date(Date.UTC(2026, 6, n));
    const add = (
      name: string,
      createdAt: number,
      dueAt?: number,
      completedAt?: number,
    ) => ({
      name,
      createdAt: day(createdAt),
      dueAt: dueAt ? day(dueAt) : null,
      completedAt: completedAt ? day(completedAt) : null,
    });
    const groups = groupReminders(
      [
        add("later", 1, 30),
        add("soon", 2, 21),
        add("just missed", 1, 20),
        add("long overdue", 3, 5),
        add("older", 1),
        add("newer", 2),
        add("done first", 3, 5, 10),
        add("done last", 1, 30, 12),
      ],
      now,
    );
    const names = Object.fromEntries(
      Object.entries(groups).map(([section, reminders]) => [
        section,
        reminders.map(({ name }) => name),
      ]),
    );

    expect(names).toEqual({
      upcoming: ["soon", "later"],
      overdue: ["long overdue", "just missed"],
      "no-deadline": ["newer", "older"],
      completed: ["done last", "done first"],
    });
    expect(groupReminders([], now)).toEqual({
      upcoming: [],
      overdue: [],
      "no-deadline": [],
      completed: [],
    });
  });
});
