import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationCounts } from "@/components/application-counts";
import { UpcomingActivities } from "@/components/upcoming-activities";
import { requireUser } from "@/lib/auth/session";
import {
  countApplications,
  listUpcomingActivities,
  UPCOMING_DAYS,
} from "@/lib/dashboard/dashboard";

export const metadata: Metadata = { title: "Dashboard | JAT" };

export default async function DashboardPage() {
  const user = await requireUser();
  const [counts, activities] = await Promise.all([
    countApplications(user.id),
    listUpcomingActivities(user.id),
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

      <section aria-labelledby="upcoming" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="upcoming" className="text-lg font-semibold tracking-tight">
            Upcoming activities
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Interviews, assessment deadlines and reminders in the next{" "}
            {UPCOMING_DAYS} days
          </p>
        </div>
        {activities.length > 0 ? (
          <UpcomingActivities
            activities={activities}
            timezone={user.timezone}
          />
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">
            Nothing in the next {UPCOMING_DAYS} days.
          </p>
        )}
      </section>
    </>
  );
}
