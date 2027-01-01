import Link from "next/link";
import {
  DEFAULT_QUERY,
  getApplicationsHref,
} from "@/lib/applications/application-query";
import { STATUS_LABELS } from "@/lib/applications/options";
import type { countApplications } from "@/lib/dashboard/dashboard";
import { CountUp } from "./count-up";
import { STATUS_TONES } from "./tones";

type ApplicationCountsProps = {
  counts: Awaited<ReturnType<typeof countApplications>>;
};

const totalClass = "flex flex-wrap items-baseline gap-x-2";
const numberClass = "text-2xl font-black";
const noteClass = "text-sm text-muted";

/** How many applications the user has, in total and in each status. */
export function ApplicationCounts({ counts }: ApplicationCountsProps) {
  return (
    <>
      <ul
        aria-label="Totals"
        className="enter-soft flex flex-wrap gap-x-8 gap-y-1"
      >
        <li>
          <Link href="/applications" className={`group ${totalClass}`}>
            <span className="link group-hover:decoration-3">Current</span>{" "}
            <span className={numberClass}>
              <CountUp value={counts.unarchived} />
            </span>{" "}
            <span className={noteClass}>Not archived</span>
          </Link>
        </li>
        <li className={totalClass}>
          <span className="font-medium">Ongoing</span>{" "}
          <span className={numberClass}>
            <CountUp value={counts.ongoing} />
          </span>{" "}
          <span className={noteClass}>Current, not rejected or withdrawn</span>
        </li>
        <li className={totalClass}>
          <span className="font-medium">Lifetime</span>{" "}
          <span className={numberClass}>
            <CountUp value={counts.lifetime} />
          </span>{" "}
          <span className={noteClass}>Including archived</span>
        </li>
      </ul>
      <ul
        aria-label="By status"
        // The gaps are the lines between the colors.
        className="box grid grid-cols-3 gap-[3px] bg-line! lg:grid-cols-7"
      >
        {counts.byStatus.map(({ status, count }, index) => (
          <li
            key={status}
            data-tone={STATUS_TONES[status]}
            style={{ "--i": index } as React.CSSProperties}
            className="enter-fill max-lg:last:col-span-full"
          >
            <Link
              href={getApplicationsHref({ ...DEFAULT_QUERY, status })}
              className="cell flex h-full flex-col gap-3 px-3 pt-4 pb-3 -outline-offset-6 hover:underline sm:px-4"
            >
              <span className="font-semibold">{STATUS_LABELS[status]}</span>{" "}
              <span className="tone-text text-4xl leading-none font-black">
                <CountUp value={count} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
