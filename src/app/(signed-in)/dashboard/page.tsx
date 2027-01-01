import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationCounts } from "@/components/application-counts";
import { ActivitySummary, getActivityHref } from "@/components/activity-list";
import { DateTime } from "@/components/date-time";
import { Entrance } from "@/components/entrance";
import { PeriodStatistics } from "@/components/period-statistics";
import { KIND_TONES } from "@/components/tones";
import { Week } from "@/components/week";
import { requireUser } from "@/lib/auth/session";
import { isDemoUser } from "@/lib/demo/demo-user";
import {
  countApplications,
  listOverdueReminders,
  listUpcomingActivities,
  PERIOD_DAYS,
} from "@/lib/dashboard/dashboard";
import { getHeadline, pickNextUp } from "@/lib/dashboard/headline";
import { parsePeriod } from "@/lib/dashboard/period";
import { getStatistics } from "@/lib/dashboard/statistics";

export const metadata: Metadata = { title: "Dashboard | JAT" };

export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  const user = await requireUser();
  const period = parsePeriod((await searchParams).period);
  const now = new Date();
  const [counts, overdue, upcoming, statistics] = await Promise.all([
    countApplications(user.id),
    listOverdueReminders(user.id, now),
    listUpcomingActivities(user.id, now),
    getStatistics(user.id, { period, now, timezone: user.timezone }),
  ]);

  const nextUp = pickNextUp(upcoming);

  return (
    <Entrance>
      <h1 className="sr-only">Dashboard</h1>

      {(nextUp || overdue.length > 0) && (
        <div className="flex flex-wrap gap-5">
          {nextUp && (
            <section
              aria-labelledby="next-up"
              data-tone={KIND_TONES[nextUp.kind]}
              className="enter-block slab slab-raised flex min-w-0 grow-2 basis-80 flex-col items-start gap-4 px-5 py-5 sm:px-7 sm:py-6"
            >
              <p className="enter-stamp tag -rotate-2">
                {nextUp.kind !== "interview" && "Deadline: "}
                <DateTime date={nextUp.at} timezone={user.timezone} />
              </p>
              <h2 id="next-up" className="page-title sm:text-5xl!">
                {getHeadline(nextUp)}
              </h2>
              <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-2">
                <Link href={getActivityHref(nextUp)} className="btn btn-raised">
                  {nextUp.application
                    ? "Open application"
                    : "See all reminders"}
                </Link>
                {nextUp.application && (
                  <p className="font-medium [overflow-wrap:anywhere]">
                    {nextUp.application.jobTitle}
                  </p>
                )}
              </div>
            </section>
          )}

          {overdue.length > 0 && (
            <section
              aria-labelledby="overdue"
              data-tone="red"
              style={{ "--i": nextUp ? 1 : 0 } as React.CSSProperties}
              className="enter-block slab slab-raised flex min-w-0 grow basis-64 flex-col gap-4 px-5 py-5 sm:px-6"
            >
              <div className="flex flex-col gap-1">
                <h2 id="overdue" className="heading">
                  Overdue reminders
                </h2>
                <p className="text-sm text-muted">
                  Deadlines that passed in the last {PERIOD_DAYS} days
                </p>
              </div>
              <ul className="flex flex-col gap-4">
                {overdue.map((activity) => (
                  <li key={activity.id}>
                    <ActivitySummary
                      activity={activity}
                      timezone={user.timezone}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <section aria-labelledby="applications" className="flex flex-col gap-4">
        <h2 id="applications" className="enter-soft heading">
          Applications
        </h2>
        {counts.lifetime > 0 ? (
          <ApplicationCounts counts={counts} />
        ) : (
          <div
            data-tone="yellow"
            className="enter-block slab slab-raised flex flex-col items-start gap-4 px-5 py-6 sm:px-7"
          >
            <p className="text-lg font-medium">You have no applications yet.</p>
            <Link href="/applications/new" className="btn btn-raised">
              Add your first application
            </Link>
          </div>
        )}
      </section>

      <section aria-labelledby="upcoming" className="flex flex-col gap-4">
        <div
          style={{ "--i": 2 } as React.CSSProperties}
          className="enter-soft flex flex-col gap-1"
        >
          <h2 id="upcoming" className="heading">
            Upcoming activities
          </h2>
          <p className="text-sm text-muted">
            Interviews, assessment deadlines and reminders in the next{" "}
            {PERIOD_DAYS} days
          </p>
        </div>
        {upcoming.length > 0 ? (
          <Week activities={upcoming} now={now} timezone={user.timezone} />
        ) : (
          <p>Nothing in the next {PERIOD_DAYS} days.</p>
        )}
      </section>

      {counts.lifetime > 0 && (
        <section
          aria-labelledby="statistics"
          style={{ "--i": 4 } as React.CSSProperties}
          className="enter-soft flex flex-col gap-4"
        >
          <h2 id="statistics" className="heading">
            Statistics
          </h2>
          <PeriodStatistics period={period} statistics={statistics} />
        </section>
      )}

      <p className="text-sm break-words text-muted">
        Signed in as {user.name}
        {!isDemoUser(user) && ` (${user.email})`}
      </p>
    </Entrance>
  );
}
