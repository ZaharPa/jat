/** The sections that reminders are listed in, in the order they are shown. */
export const REMINDER_SECTIONS = [
  "upcoming",
  "overdue",
  "no-deadline",
  "completed",
] as const;

export type ReminderSection = (typeof REMINDER_SECTIONS)[number];

export const SECTION_LABELS: Record<ReminderSection, string> = {
  upcoming: "Upcoming",
  overdue: "Overdue",
  "no-deadline": "No deadline",
  completed: "Completed",
};

type ReminderTimes = {
  dueAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
};

export function getSection(
  { dueAt, completedAt }: Pick<ReminderTimes, "dueAt" | "completedAt">,
  now: Date,
): ReminderSection {
  if (completedAt) return "completed";
  if (!dueAt) return "no-deadline";
  return dueAt > now ? "upcoming" : "overdue";
}

/**
 * Sorts reminders into their sections: the earliest deadline first, the newest
 * first without one, and the latest completed first.
 */
export function groupReminders<T extends ReminderTimes>(
  reminders: T[],
  now: Date,
): Record<ReminderSection, T[]> {
  const sections: Record<ReminderSection, T[]> = {
    upcoming: [],
    overdue: [],
    "no-deadline": [],
    completed: [],
  };
  for (const reminder of reminders) {
    sections[getSection(reminder, now)].push(reminder);
  }

  const byDeadline = (a: T, b: T) => Number(a.dueAt) - Number(b.dueAt);
  sections.upcoming.sort(byDeadline);
  sections.overdue.sort(byDeadline);
  sections["no-deadline"].sort(
    (a, b) => Number(b.createdAt) - Number(a.createdAt),
  );
  sections.completed.sort(
    (a, b) => Number(b.completedAt) - Number(a.completedAt),
  );
  return sections;
}
