import Link from "next/link";
import {
  DEFAULT_QUERY,
  getApplicationsHref,
} from "@/lib/applications/application-query";
import { STATUS_LABELS } from "@/lib/applications/options";
import type { countApplications } from "@/lib/dashboard/dashboard";

type ApplicationCountsProps = {
  counts: Awaited<ReturnType<typeof countApplications>>;
};

const tileClass =
  "flex h-full flex-col rounded-md border border-zinc-300 px-4 py-3 dark:border-zinc-700";
const linkClass = `${tileClass} hover:border-foreground dark:hover:border-foreground`;
const noteClass = "text-sm text-zinc-600 dark:text-zinc-400";

/** How many applications the user has, in total and in each status. */
export function ApplicationCounts({ counts }: ApplicationCountsProps) {
  return (
    <>
      <ul aria-label="Totals" className="grid gap-3 sm:grid-cols-3">
        <li>
          <Link href="/applications" className={linkClass}>
            <span className="font-medium">Current</span>{" "}
            <span className="text-3xl font-semibold">{counts.unarchived}</span>{" "}
            <span className={noteClass}>Not archived</span>
          </Link>
        </li>
        <li className={tileClass}>
          <span className="font-medium">Ongoing</span>{" "}
          <span className="text-3xl font-semibold">{counts.ongoing}</span>{" "}
          <span className={noteClass}>Current, not rejected or withdrawn</span>
        </li>
        <li className={tileClass}>
          <span className="font-medium">Lifetime</span>{" "}
          <span className="text-3xl font-semibold">{counts.lifetime}</span>{" "}
          <span className={noteClass}>Including archived</span>
        </li>
      </ul>
      <h3 className="font-medium">Current applications by status</h3>
      <ul
        aria-label="By status"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7"
      >
        {counts.byStatus.map(({ status, count }) => (
          <li key={status}>
            <Link
              href={getApplicationsHref({ ...DEFAULT_QUERY, status })}
              className={linkClass}
            >
              <span className="text-sm">{STATUS_LABELS[status]}</span>{" "}
              <span className="text-2xl font-semibold">{count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
