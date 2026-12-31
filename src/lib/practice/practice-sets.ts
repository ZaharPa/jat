import { askAi } from "@/lib/ai/ai";
import { getApplication, lockApplication } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/validation/uuid";
import { getJobText, getPracticePrompt } from "./prompt";
import { readQuestions, type PracticeQuestion } from "./questions";
import { isPracticeType, PRACTICE_TYPES, type PracticeType } from "./types";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

export type PracticeSet = {
  id: string;
  type: PracticeType;
  questions: PracticeQuestion[];
  createdAt: Date;
};

/** At most one for each type. Empty if the user has no such application. */
export async function listPracticeSets(
  userId: string,
  applicationId: string,
): Promise<PracticeSet[]> {
  if (!isUuid(applicationId)) return [];
  const sets = await prisma.practiceSet.findMany({
    where: {
      applicationId,
      application: { userId },
      type: { in: PRACTICE_TYPES },
    },
    select: { id: true, type: true, questions: true, createdAt: true },
    orderBy: { type: "asc" },
  });
  // Only createPracticeSet() writes these, after checking them.
  return sets as unknown as PracticeSet[];
}

export type CreateResult =
  | "saved"
  | "not-found"
  | "archived"
  | "no-type"
  | "no-job-text"
  /** `error` is a message to show to the user. */
  | { error: string };

/**
 * Has AI write questions for a type of interview, and saves them in place of
 * the earlier ones for that type. If anything fails, the earlier ones stay.
 */
export async function createPracticeSet(
  userId: string,
  applicationId: string,
  type: string,
): Promise<CreateResult> {
  if (!isPracticeType(type)) return "no-type";
  const application = await getApplication(userId, applicationId);
  if (!application) return "not-found";
  if (application.archivedAt) return "archived";
  const job = getJobText(application);
  if (!job) return "no-job-text";

  const { answer, error } = await askAi(
    userId,
    getPracticePrompt(type, job.text),
    (reply) => readQuestions(reply, job.passages),
  );
  if (!answer) return { error };

  // Not around the request above, which can take half a minute.
  return prisma.$transaction(async (tx) => {
    const current = await lockApplication(tx, userId, applicationId);
    if (!current) return "not-found";
    if (current.isArchived) return "archived";

    await tx.practiceSet.deleteMany({ where: { applicationId, type } });
    await tx.practiceSet.create({
      data: { applicationId, type, questions: answer },
    });
    return "saved";
  });
}

export async function deletePracticeSet(
  userId: string,
  id: string,
): Promise<"deleted" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const found = await tx.practiceSet.findFirst({
      where: { id, application: { userId } },
      select: { applicationId: true },
    });
    if (!found) return "not-found";
    const application = await lockApplication(tx, userId, found.applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";

    // It can be replaced or deleted while waiting for the lock.
    const { count } = await tx.practiceSet.deleteMany({ where: { id } });
    return count > 0 ? "deleted" : "not-found";
  });
}
