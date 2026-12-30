import Link from "next/link";
import type { UpcomingActivity } from "@/lib/dashboard/dashboard";
import { DateTime } from "./date-time";

const KINDS = {
  interview: { label: "Interview", section: "interviews" },
  assessment: { label: "Assessment", section: "assessments" },
  reminder: { label: "Reminder", section: "reminders" },
} as const;

type UpcomingActivitiesProps = {
  activities: UpcomingActivity[];
  timezone: string | null | undefined;
};

/** Interviews and deadlines in one list, each with a link to where it is. */
export function UpcomingActivities({
  activities,
  timezone,
}: UpcomingActivitiesProps) {
  return (
    <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
      {activities.map(({ id, kind, title, at, application }) => (
        <li
          key={id}
          className="flex flex-col gap-2 py-3 [overflow-wrap:anywhere]"
        >
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium">{title}</span>{" "}
            <span className="rounded-full border border-current px-2 py-0.5 text-xs">
              {KINDS[kind].label}
            </span>
          </p>
          <p className="text-sm">
            {kind !== "interview" && "Deadline: "}
            <DateTime date={at} timezone={timezone} />
          </p>
          <Link
            href={
              application
                ? `/applications/${application.id}#${KINDS[kind].section}`
                : "/reminders"
            }
            className="self-start text-sm underline"
          >
            {application
              ? `${application.jobTitle} at ${application.company.name}`
              : "Open reminders"}
          </Link>
        </li>
      ))}
    </ul>
  );
}
