import Link from "next/link";
import type { Activity } from "@/lib/dashboard/dashboard";
import { DateTime } from "./date-time";

const KINDS = {
  interview: { label: "Interview", section: "interviews" },
  assessment: { label: "Assessment", section: "assessments" },
  reminder: { label: "Reminder", section: "reminders" },
} as const;

/** The place on the site where an activity is. */
export function getActivityHref({ kind, application }: Activity): string {
  return application
    ? `/applications/${application.id}#${KINDS[kind].section}`
    : "/reminders";
}

type ActivitySummaryProps = {
  activity: Activity;
  timezone: string | null | undefined;
  /** Leaves out the date, where a heading already says it. */
  timeOnly?: boolean;
};

/** An interview or a deadline, with a link to where it is. */
export function ActivitySummary({
  activity,
  timezone,
  timeOnly = false,
}: ActivitySummaryProps) {
  const { kind, title, at, application } = activity;

  return (
    <div className="flex flex-col items-start gap-1 [overflow-wrap:anywhere]">
      <p>
        <span className="font-bold">{title}</span>{" "}
        <span className="block text-sm">{KINDS[kind].label}</span>
      </p>
      <p className="text-sm font-medium">
        {kind !== "interview" && "Deadline: "}
        <DateTime
          date={at}
          timezone={timezone}
          style={timeOnly ? "time" : "full"}
        />
      </p>
      <Link href={getActivityHref(activity)} className="link text-sm">
        {application
          ? `${application.jobTitle} at ${application.company.name}`
          : "Open reminders"}
      </Link>
    </div>
  );
}
