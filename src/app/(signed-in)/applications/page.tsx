import type { Metadata } from "next";
import Link from "next/link";
import { listApplications } from "@/lib/applications/applications";
import { STATUS_LABELS } from "@/lib/applications/options";
import { requireUser } from "@/lib/auth/session";
import { formatDateOnly } from "@/lib/time/format";

export const metadata: Metadata = { title: "Applications | JAT" };

export default async function ApplicationsPage() {
  const user = await requireUser();
  const applications = await listApplications(user.id);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
        <Link
          href="/applications/new"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
        >
          Add application
        </Link>
      </div>

      {applications.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">
          You have no applications yet.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
          {applications.map(({ id, jobTitle, status, appliedOn, company }) => (
            <li
              key={id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3"
            >
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <Link
                  href={`/applications/${id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {jobTitle}
                </Link>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {company.name}
                </p>
              </div>
              <p className="flex items-center gap-3 text-sm text-zinc-600 dark:text-zinc-400">
                {appliedOn && <span>Applied {formatDateOnly(appliedOn)}</span>}
                <span className="rounded-full border border-current px-2 py-0.5 text-foreground">
                  {STATUS_LABELS[status]}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
