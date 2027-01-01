"use client";

import type { Activity } from "@/lib/dashboard/dashboard";
import { groupByDay } from "@/lib/dashboard/days";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { ActivitySummary } from "./activity-list";
import { KIND_TONES } from "./tones";

type WeekProps = {
  activities: Activity[];
  /** When the page was made. The first day is the one it is on. */
  now: Date;
  /** The user's setting. Without one, the browser's timezone is used. */
  timezone: string | null | undefined;
};

/** Upcoming activities under the days they are on. */
export function Week({ activities, now, timezone }: WeekProps) {
  const browserTimezone = useBrowserTimezone();
  const shownTimezone = timezone || browserTimezone;

  // The server cannot know which day a time is on in the browser's timezone.
  if (!shownTimezone) {
    return (
      <Activities
        activities={activities}
        timezone={timezone}
        timeOnly={false}
      />
    );
  }

  return (
    <div className="grid gap-x-3 gap-y-4 lg:auto-cols-fr lg:grid-flow-col">
      {groupByDay(activities, now, shownTimezone).map((day, index) => (
        <div
          key={day.date}
          style={{ "--i": index } as React.CSSProperties}
          className={`flex min-w-0 flex-col gap-2.5 ${day.activities.length === 0 ? "max-lg:hidden" : ""}`}
        >
          <h3 className="flex items-center gap-2 font-medium">
            <span
              className={`enter-dot grid size-9 shrink-0 place-items-center rounded-full border-3 border-line font-black ${index === 0 ? "bg-text text-paper" : ""}`}
            >
              {day.dayOfMonth}
            </span>
            {day.weekday}
          </h3>
          {day.activities.length > 0 && (
            <Activities
              activities={day.activities}
              timezone={timezone}
              timeOnly
            />
          )}
        </div>
      ))}
    </div>
  );
}

type ActivitiesProps = Omit<WeekProps, "now"> & { timeOnly: boolean };

function Activities({ activities, timezone, timeOnly }: ActivitiesProps) {
  return (
    <ul className="flex flex-col gap-2.5">
      {activities.map((activity) => (
        <li
          key={activity.id}
          data-tone={KIND_TONES[activity.kind]}
          className="enter-drop slab slab-small px-3 py-2.5"
        >
          <ActivitySummary
            activity={activity}
            timezone={timezone}
            timeOnly={timeOnly}
          />
        </li>
      ))}
    </ul>
  );
}
