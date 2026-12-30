import type { Prisma } from "@/generated/prisma/client";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import {
  isResponseStatus,
  isSubmittedStatus,
  STATUS_LABELS,
} from "@/lib/applications/options";
import { prisma } from "@/lib/prisma";
import { getLocalDate } from "@/lib/time/local-time";
import { PERIODS, type Period } from "./period";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

const DAY = 24 * 60 * 60 * 1000;
const STATUSES = Object.keys(STATUS_LABELS) as ApplicationStatus[];
const SUBMITTED = STATUSES.filter(isSubmittedStatus);
const RESPONSES = STATUSES.filter(isResponseStatus);

/** Where the calendar day starts first. */
const EARLIEST_TIMEZONE = "Pacific/Kiritimati";

/** Applications that have or had one of the statuses, except by mistake. */
const reached = (statuses: ApplicationStatus[]): Prisma.ApplicationWhereInput => ({
  OR: [
    { status: { in: statuses } },
    {
      statusHistory: {
        some: { newStatus: { in: statuses }, markedMistakeAt: null },
      },
    },
  ],
});

type StatisticsOptions = {
  period: Period;
  now: Date;
  /** The user's setting. The server does not know the browser's timezone. */
  timezone: string | null | undefined;
};

/**
 * What happened in a period that ends now. Includes archived applications,
 * because archiving one does not undo what happened.
 */
export async function getStatistics(
  userId: string,
  { period, now, timezone }: StatisticsOptions,
) {
  const { days } = PERIODS[period];
  const start = days === null ? null : new Date(now.getTime() - days * DAY);
  // Stored as midnight UTC on the day.
  const toDateOnly = (moment: Date, zone: string) =>
    new Date(getLocalDate(moment, zone));

  const submitted: Prisma.ApplicationWhereInput = {
    userId,
    // This also leaves out applications without a date. Without a timezone, the
    // last day is late enough to count what was sent today anywhere.
    appliedOn: {
      gte: start ? toDateOnly(start, timezone || "UTC") : undefined,
      lte: toDateOnly(now, timezone || EARLIEST_TIMEZONE),
    },
    ...reached(SUBMITTED),
  };

  const [submittedCount, responseCount, interviewCount] = await Promise.all([
    prisma.application.count({ where: submitted }),
    prisma.application.count({
      where: { AND: [submitted, reached(RESPONSES)] },
    }),
    prisma.interview.count({
      where: {
        application: { userId },
        scheduledAt: { gte: start ?? undefined, lte: now },
        outcome: { not: "CANCELLED" },
      },
    }),
  ]);

  return {
    submitted: submittedCount,
    responses: responseCount,
    interviews: interviewCount,
  };
}
