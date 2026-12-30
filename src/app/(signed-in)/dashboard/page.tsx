import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationCounts } from "@/components/application-counts";
import { ActivityList } from "@/components/activity-list";
import { PeriodStatistics } from "@/components/period-statistics";
import { requireUser } from "@/lib/auth/session";
import {
  countApplications,
  listOverdueReminders,
  listUpcomingActivities,
  PERIOD_DAYS,
} from "@/lib/dashboard/dashboard";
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

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm break-words text-zinc-600 dark:text-zinc-400">
          Signed in as {user.name} ({user.email})
        </p>
      </div>

      <section aria-labelledby="applications" className="flex flex-col gap-4">
        <h2 id="applications" className="text-lg font-semibold tracking-tight">
          Applications
        </h2>
        {counts.lifetime > 0 ? (
          <ApplicationCounts counts={counts} />
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">
            You have no applications yet.{" "}
            <Link href="/applications/new" className="underline">
              Add your first application
            </Link>
          </p>
        )}
      </section>

      {overdue.length > 0 && (
        <section aria-labelledby="overdue" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="overdue" className="text-lg font-semibold tracking-tight">
              Overdue reminders
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Deadlines that passed in the last {PERIOD_DAYS} days
            </p>
          </div>
          <ActivityList activities={overdue} timezone={user.timezone} />
        </section>
      )}

      <section aria-labelledby="upcoming" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="upcoming" className="text-lg font-semibold tracking-tight">
            Upcoming activities
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Interviews, assessment deadlines and reminders in the next{" "}
            {PERIOD_DAYS} days
          </p>
        </div>
        {upcoming.length > 0 ? (
          <ActivityList activities={upcoming} timezone={user.timezone} />
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">
            Nothing in the next {PERIOD_DAYS} days.
          </p>
        )}
      </section>

      {counts.lifetime > 0 && (
        <section aria-labelledby="statistics" className="flex flex-col gap-4">
          <h2 id="statistics" className="text-lg font-semibold tracking-tight">
            Statistics
          </h2>
          <PeriodStatistics period={period} statistics={statistics} />
        </section>
      )}
    </>
  );
}
