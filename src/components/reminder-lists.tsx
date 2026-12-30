"use client";

import { useEffect, useRef, useState } from "react";
import type { ApplicationOption } from "@/lib/reminders/application-options";
import {
  REMINDER_SECTIONS,
  SECTION_LABELS,
  type ReminderSection,
} from "@/lib/reminders/sections";
import { ReminderItem, type Reminder } from "./reminder-item";

type ReminderListsProps = {
  sections: Record<ReminderSection, Reminder[]>;
  applications: ApplicationOption[];
  timezone: string | null | undefined;
};

/** Reminders under their sections' headings. */
export function ReminderLists({
  sections,
  applications,
  timezone,
}: ReminderListsProps) {
  const [changed, setChanged] = useState<{
    id: string;
    from: ReminderSection;
  }>();
  const headings = useRef<Partial<Record<ReminderSection, HTMLElement | null>>>(
    {},
  );

  // Found in the current lists, because only the server knows where it went.
  const from = changed?.from;
  const to = REMINDER_SECTIONS.find((section) =>
    sections[section].some(({ id }) => id === changed?.id),
  );
  const hasMoved = to !== undefined && to !== from;
  const moved = hasMoved && sections[to].find(({ id }) => id === changed?.id);

  // Its buttons moved with it. Keyboard users stay where they were instead.
  useEffect(() => {
    if (hasMoved && from) headings.current[from]?.focus({ preventScroll: true });
  }, [hasMoved, from, changed]);

  return (
    <>
      {REMINDER_SECTIONS.map((section) => (
        <section
          key={section}
          aria-labelledby={section}
          className="flex flex-col gap-3"
        >
          <h2
            id={section}
            ref={(heading) => {
              headings.current[section] = heading;
            }}
            tabIndex={-1}
            className="text-lg font-semibold tracking-tight"
          >
            {SECTION_LABELS[section]}
          </h2>
          {sections[section].length > 0 ? (
            <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
              {sections[section].map((reminder) => (
                <ReminderItem
                  key={reminder.id}
                  reminder={reminder}
                  section={section}
                  timezone={timezone}
                  applications={applications}
                  onChanged={() =>
                    setChanged({ id: reminder.id, from: section })
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">None</p>
          )}
        </section>
      ))}
      {/* Stays on screen, because the reminder can move out of sight. */}
      <p
        role="status"
        className="sticky bottom-4 self-start rounded-md border border-zinc-400 bg-background px-3 py-2 text-sm [overflow-wrap:anywhere] empty:hidden dark:border-zinc-600"
      >
        {moved && (
          <>
            “{moved.text.length > 80 ? `${moved.text.slice(0, 80)}…` : moved.text}”
            moved to{" "}
            {SECTION_LABELS[to]}.
          </>
        )}
      </p>
    </>
  );
}
