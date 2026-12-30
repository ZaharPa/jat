import Link from "next/link";
import {
  getDashboardHref,
  PERIODS,
  type Period,
} from "@/lib/dashboard/period";
import type { getStatistics } from "@/lib/dashboard/statistics";
import { noteClass, tileClass } from "./tile-styles";

type PeriodStatisticsProps = {
  period: Period;
  statistics: Awaited<ReturnType<typeof getStatistics>>;
};

/** Results of the job search in a period, and links to other periods. */
export function PeriodStatistics({
  period,
  statistics: { submitted, responses, interviews },
}: PeriodStatisticsProps) {
  return (
    <>
      <nav
        aria-label="Period"
        className="flex self-start overflow-hidden rounded-md border border-zinc-400 text-sm dark:border-zinc-600"
      >
        {(Object.keys(PERIODS) as Period[]).map((key) => (
          <Link
            key={key}
            href={getDashboardHref(key)}
            // Back still leaves the dashboard, and the page stays in place.
            replace
            scroll={false}
            aria-current={key === period ? "true" : undefined}
            className="px-3 py-1 font-medium -outline-offset-2 aria-[current=true]:bg-foreground aria-[current=true]:text-background"
          >
            {PERIODS[key].label}
          </Link>
        ))}
      </nav>
      <ul aria-label="Statistics" className="grid gap-3 sm:grid-cols-3">
        <li className={tileClass}>
          <span className="font-medium">Submitted applications</span>{" "}
          <span className="text-3xl font-semibold">{submitted}</span>{" "}
          <span className={noteClass}>By application date</span>
        </li>
        <li className={tileClass}>
          <span className="font-medium">Interviews held</span>{" "}
          <span className="text-3xl font-semibold">{interviews}</span>{" "}
          <span className={noteClass}>Not counting cancelled ones</span>
        </li>
        <li className={tileClass}>
          <span className="font-medium">Response rate</span>{" "}
          <span className="text-3xl font-semibold">
            {submitted > 0
              ? `${Math.round((responses / submitted) * 100)}%`
              : "No data"}
          </span>{" "}
          <span className={noteClass}>
            {submitted > 0
              ? `${responses} of ${submitted} submitted got a response`
              : "No submitted applications"}
          </span>
        </li>
      </ul>
      <p className={noteClass}>
        Includes archived applications. Applications without an application date
        are left out of submitted applications and the response rate.
      </p>
    </>
  );
}
