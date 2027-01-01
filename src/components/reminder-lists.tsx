"use client";

import { useEffect, useRef, useState } from "react";
import type { ApplicationOption } from "@/lib/reminders/application-options";
import {
  REMINDER_SECTIONS,
  SECTION_LABELS,
  type ReminderSection,
} from "@/lib/reminders/sections";
import { Folder } from "./folder";
import { ReminderItem, type Reminder } from "./reminder-item";
import { REMINDER_TONES } from "./tones";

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
    if (hasMoved && from)
      headings.current[from]?.focus({ preventScroll: true });
  }, [hasMoved, from, changed]);

  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] items-start gap-5">
        {REMINDER_SECTIONS.map((section) => (
          <Folder
            key={section}
            tone={REMINDER_TONES[section]}
            headingId={section}
            heading={SECTION_LABELS[section]}
            count={sections[section].length}
            headingProps={{
              ref: (heading) => {
                headings.current[section] = heading;
              },
              tabIndex: -1,
            }}
          >
            {sections[section].length > 0 ? (
              <ul className="rows">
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
              <p className="row text-muted">None</p>
            )}
          </Folder>
        ))}
      </div>
      {/* Stays on screen, because the reminder can move out of sight. */}
      <p
        role="status"
        className="tag sticky bottom-4 self-start [overflow-wrap:anywhere] empty:hidden"
      >
        {moved && (
          <>
            “
            {moved.text.length > 80
              ? `${moved.text.slice(0, 80)}…`
              : moved.text}
            ” moved to {SECTION_LABELS[to]}.
          </>
        )}
      </p>
    </>
  );
}
