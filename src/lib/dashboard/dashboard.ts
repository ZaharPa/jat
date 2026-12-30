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

export const UPCOMING_DAYS = 7;

export type UpcomingActivity = {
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

const getTitle = (label: string, description: string | null) =>
  description ? `${label}: ${description}` : label;

/**
 * What the user has to attend or finish in the next days, the earliest first.
 * Leaves out what is done or cancelled, and archived applications.
 */
export async function listUpcomingActivities(
  userId: string,
  now = new Date(),
): Promise<UpcomingActivity[]> {
  const period = {
    gt: now,
    lte: new Date(now.getTime() + UPCOMING_DAYS * 24 * 60 * 60 * 1000),
  };
  const isCurrent = { userId, archivedAt: null };
  const application = {
    select: { id: true, jobTitle: true, company: { select: { name: true } } },
  };
  // Settles ties within each kind. The sort below keeps this order.
  const orderBy = [{ createdAt: "asc" }, { id: "asc" }] as const;

  const [interviews, assessments, reminders] = await Promise.all([
    prisma.interview.findMany({
      where: { scheduledAt: period, outcome: "PENDING", application: isCurrent },
      select: {
        id: true,
        type: true,
        typeDescription: true,
        scheduledAt: true,
        application,
      },
      orderBy: [...orderBy],
    }),
    prisma.assessment.findMany({
      where: { deadline: period, status: "PENDING", application: isCurrent },
      select: {
        id: true,
        type: true,
        typeDescription: true,
        deadline: true,
        application,
      },
      orderBy: [...orderBy],
    }),
    prisma.reminder.findMany({
      where: {
        userId,
        dueAt: period,
        completedAt: null,
        OR: [{ applicationId: null }, { application: isCurrent }],
      },
      select: { id: true, text: true, dueAt: true, application },
      orderBy: [...orderBy],
    }),
  ]);

  const activities: UpcomingActivity[] = [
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
    ...reminders.flatMap(({ id, text, dueAt, application }) =>
      dueAt
        ? { id, kind: "reminder" as const, title: text, at: dueAt, application }
        : [],
    ),
  ];
  return activities.sort((a, b) => a.at.getTime() - b.at.getTime());
}
