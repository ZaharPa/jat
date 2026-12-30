import type { Prisma } from "@/generated/prisma/client";
import { lockApplication } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/validation/uuid";
import type { AssessmentInput } from "./assessment-input";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

/** Keeps only the fields a user may set. Types are not checked at runtime. */
function pickFields(input: AssessmentInput): AssessmentInput {
  return {
    type: input.type,
    typeDescription: input.typeDescription,
    deadline: input.deadline,
    status: input.status,
  };
}

/**
 * The latest deadline first, then those without one. Empty if the user has no
 * such application.
 */
export async function listAssessments(userId: string, applicationId: string) {
  if (!isUuid(applicationId)) return [];
  return prisma.assessment.findMany({
    where: { applicationId, application: { userId } },
    select: {
      id: true,
      type: true,
      typeDescription: true,
      deadline: true,
      status: true,
    },
    orderBy: [
      { deadline: { sort: "desc", nulls: "last" } },
      { createdAt: "desc" },
      { id: "desc" },
    ],
  });
}

export async function createAssessment(
  userId: string,
  applicationId: string,
  input: AssessmentInput,
): Promise<"saved" | "not-found" | "archived"> {
  if (!isUuid(applicationId)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const application = await lockApplication(tx, userId, applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";

    await tx.assessment.create({
      data: { ...pickFields(input), applicationId },
    });
    return "saved";
  });
}

/** Finds an assessment that may be changed, after locking its application. */
async function lockAssessment(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
) {
  const where = { id, application: { userId } };
  const found = await tx.assessment.findFirst({
    where,
    select: { applicationId: true },
  });
  if (!found) return "not-found";
  const application = await lockApplication(tx, userId, found.applicationId);
  if (!application) return "not-found";
  if (application.isArchived) return "archived";

  // Read again, because it can be deleted while waiting for the lock.
  return (await tx.assessment.findFirst({ where })) ?? "not-found";
}

export async function updateAssessment(
  userId: string,
  id: string,
  input: AssessmentInput,
): Promise<"saved" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const assessment = await lockAssessment(tx, userId, id);
    if (typeof assessment === "string") return assessment;
    await tx.assessment.update({ where: { id }, data: pickFields(input) });
    return "saved";
  });
}

export async function deleteAssessment(
  userId: string,
  id: string,
): Promise<"deleted" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const assessment = await lockAssessment(tx, userId, id);
    if (typeof assessment === "string") return assessment;
    await tx.assessment.delete({ where: { id } });
    return "deleted";
  });
}
