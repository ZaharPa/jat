import Link from "next/link";
import { getDashboardHref, PERIODS, type Period } from "@/lib/dashboard/period";
import type { getStatistics } from "@/lib/dashboard/statistics";
import { CountUp } from "./count-up";

const numberClass = "text-4xl leading-none font-black";
const noteClass = "text-sm text-muted";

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
      <nav aria-label="Period" className="segments self-start text-sm">
        {(Object.keys(PERIODS) as Period[]).map((key) => (
          <Link
            key={key}
            href={getDashboardHref(key)}
            // Back still leaves the dashboard, and the page stays in place.
            replace
            scroll={false}
            aria-current={key === period ? "true" : undefined}
            className="segment max-sm:px-3"
          >
            {PERIODS[key].label}
          </Link>
        ))}
      </nav>
      <ul aria-label="Statistics" className="grid gap-5 sm:grid-cols-3">
        <li className="flex flex-col items-start gap-1">
          <span className="font-medium">Submitted applications</span>{" "}
          <span className={numberClass}>
            <CountUp value={submitted} />
          </span>{" "}
          <span className={noteClass}>By application date</span>
        </li>
        <li className="flex flex-col items-start gap-1">
          <span className="font-medium">Interviews held</span>{" "}
          <span className={numberClass}>
            <CountUp value={interviews} />
          </span>{" "}
          <span className={noteClass}>Not counting cancelled ones</span>
        </li>
        <li className="flex flex-col items-start gap-1">
          <span className="font-medium">Response rate</span>{" "}
          <span className={numberClass}>
            {submitted > 0 ? (
              <CountUp
                value={Math.round((responses / submitted) * 100)}
                suffix="%"
              />
            ) : (
              "No data"
            )}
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
