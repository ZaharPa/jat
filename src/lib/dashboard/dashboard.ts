import type { ApplicationStatus } from "@/generated/prisma/enums";
import { isOngoingStatus, STATUS_LABELS } from "@/lib/applications/options";
import { ASSESSMENT_TYPE_LABELS } from "@/lib/assessments/options";
import { INTERVIEW_TYPE_LABELS } from "@/lib/interviews/options";
import { prisma } from "@/lib/prisma";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

const STATUSES = Object.keys(STATUS_LABELS) as ApplicationStatus[];

/** The user's applications in numbers. Only `lifetime` counts archived ones. */
export async function countApplications(userId: string) {
  const groups = await prisma.application.groupBy({
    by: ["status"],
    where: { userId },
    // Counting a field leaves out nulls, so this counts the archived ones.
    _count: { _all: true, archivedAt: true },
  });

  const byStatus = STATUSES.map((status) => {
    const count = groups.find((group) => group.status === status)?._count;
    return { status, count: count ? count._all - count.archivedAt : 0 };
  });
  const sum = (counts: { count: number }[]) =>
    counts.reduce((total, { count }) => total + count, 0);

  return {
    byStatus,
    unarchived: sum(byStatus),
    ongoing: sum(byStatus.filter(({ status }) => isOngoingStatus(status))),
    lifetime: sum(groups.map(({ _count }) => ({ count: _count._all }))),
  };
}

/** How far ahead upcoming activities go, and how far back overdue reminders. */
export const PERIOD_DAYS = 7;
const PERIOD = PERIOD_DAYS * 24 * 60 * 60 * 1000;

export type Activity = {
  id: string;
  kind: "interview" | "assessment" | "reminder";
  title: string;
  /** When it takes place, or its deadline. */
  at: Date;
  /** Null for a reminder that is not for an application. */
  application: {
    id: string;
    jobTitle: string;
    company: { name: string };
  } | null;
};

/** A type's label with the user's own description, if there is one. */
export const getTitle = (label: string, description: string | null) =>
  description ? `${label}: ${description}` : label;

// Settles ties. The time comes first.
const TIE_ORDER = [{ createdAt: "asc" }, { id: "asc" }] as const;

const APPLICATION = {
  select: { id: true, jobTitle: true, company: { select: { name: true } } },
} as const;

/** Open reminders due in a period, without those of archived applications. */
async function findOpenReminders(
  userId: string,
  dueAt: { gt?: Date; gte?: Date; lte: Date },
): Promise<Activity[]> {
  const reminders = await prisma.reminder.findMany({
    where: {
      userId,
      dueAt,
      completedAt: null,
      OR: [{ applicationId: null }, { application: { archivedAt: null } }],
    },
    select: { id: true, text: true, dueAt: true, application: APPLICATION },
    orderBy: [{ dueAt: "asc" }, ...TIE_ORDER],
  });
  // The filter leaves out missing deadlines, but the types do not show it.
  return reminders.flatMap(({ id, text, dueAt, application }) =>
    dueAt
      ? { id, kind: "reminder" as const, title: text, at: dueAt, application }
      : [],
  );
}

/**
 * Open reminders whose deadline passed in the last days, the earliest first.
 * Older ones are only on the page with all reminders.
 */
export function listOverdueReminders(userId: string, now: Date) {
  return findOpenReminders(userId, {
    gte: new Date(now.getTime() - PERIOD),
    lte: now,
  });
}

/**
 * What the user has to attend or finish in the next days, the earliest first.
 * Leaves out what is done or cancelled, and archived applications.
 */
export async function listUpcomingActivities(
  userId: string,
  now: Date,
): Promise<Activity[]> {
  const period = {
    gt: now,
    lte: new Date(now.getTime() + PERIOD),
  };
  const isCurrent = { userId, archivedAt: null };

  const [interviews, assessments, reminders] = await Promise.all([
    prisma.interview.findMany({
      where: { scheduledAt: period, outcome: "PENDING", application: isCurrent },
      select: {
        id: true,
        type: true,
        typeDescription: true,
        scheduledAt: true,
        application: APPLICATION,
      },
      orderBy: [...TIE_ORDER],
    }),
    prisma.assessment.findMany({
      where: { deadline: period, status: "PENDING", application: isCurrent },
      select: {
        id: true,
        type: true,
        typeDescription: true,
        deadline: true,
        application: APPLICATION,
      },
      orderBy: [...TIE_ORDER],
    }),
    findOpenReminders(userId, period),
  ]);

  const activities: Activity[] = [
    ...interviews.map(({ id, type, typeDescription, scheduledAt, application }) => ({
      id,
      kind: "interview" as const,
      title: getTitle(INTERVIEW_TYPE_LABELS[type], typeDescription),
      at: scheduledAt,
      application,
    })),
    // The filter leaves out missing deadlines, but the types do not show it.
    ...assessments.flatMap(({ id, type, typeDescription, deadline, application }) =>
      deadline
        ? {
            id,
            kind: "assessment" as const,
            title: getTitle(ASSESSMENT_TYPE_LABELS[type], typeDescription),
            at: deadline,
            application,
          }
        : [],
    ),
    ...reminders,
  ];
  // Keeps the order of ties within each kind.
  return activities.sort((a, b) => a.at.getTime() - b.at.getTime());
}
