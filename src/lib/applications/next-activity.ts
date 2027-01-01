import { getTitle, type Activity } from "@/lib/dashboard/dashboard";
import { ASSESSMENT_TYPE_LABELS } from "@/lib/assessments/options";
import { INTERVIEW_TYPE_LABELS } from "@/lib/interviews/options";
import { prisma } from "@/lib/prisma";

export type NextActivity = {
  kind: Exclude<Activity["kind"], "reminder">;
  title: string;
  /** When it takes place, or its deadline. */
  at: Date;
};

/**
 * The next Pending interview or assessment deadline of each of the given
 * applications, by the application's ID. Leaves out applications without one,
 * archived ones and other users' ones.
 */
export async function listNextActivities(
  userId: string,
  applicationIds: string[],
  now: Date,
): Promise<Map<string, NextActivity>> {
  const where = {
    applicationId: { in: applicationIds },
    application: { userId, archivedAt: null },
  };
  const [interviews, assessments] = await Promise.all([
    prisma.interview.findMany({
      where: { ...where, scheduledAt: { gt: now }, outcome: "PENDING" },
      select: {
        applicationId: true,
        type: true,
        typeDescription: true,
        scheduledAt: true,
      },
    }),
    prisma.assessment.findMany({
      where: { ...where, deadline: { gt: now }, status: "PENDING" },
      select: {
        applicationId: true,
        type: true,
        typeDescription: true,
        deadline: true,
      },
    }),
  ]);

  const next = new Map<string, NextActivity>();
  const add = (applicationId: string, activity: NextActivity) => {
    const known = next.get(applicationId);
    if (!known || activity.at < known.at) next.set(applicationId, activity);
  };
  for (const {
    applicationId,
    type,
    typeDescription,
    scheduledAt,
  } of interviews) {
    add(applicationId, {
      kind: "interview",
      title: getTitle(INTERVIEW_TYPE_LABELS[type], typeDescription),
      at: scheduledAt,
    });
  }
  for (const {
    applicationId,
    type,
    typeDescription,
    deadline,
  } of assessments) {
    // The filter leaves out missing deadlines, but the types do not show it.
    if (!deadline) continue;
    add(applicationId, {
      kind: "assessment",
      title: getTitle(ASSESSMENT_TYPE_LABELS[type], typeDescription),
      at: deadline,
    });
  }
  return next;
}
