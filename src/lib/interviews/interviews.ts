import type { Prisma } from "@/generated/prisma/client";
import { lockApplication } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/validation/uuid";
import type { InterviewInput } from "./interview-input";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

/** Keeps only the fields a user may set. Types are not checked at runtime. */
function pickFields(input: InterviewInput): InterviewInput {
  return {
    type: input.type,
    typeDescription: input.typeDescription,
    scheduledAt: input.scheduledAt,
    durationMinutes: input.durationMinutes,
    location: input.location,
    outcome: input.outcome,
  };
}

/** The latest first. Empty if the user has no such application. */
export async function listInterviews(userId: string, applicationId: string) {
  if (!isUuid(applicationId)) return [];
  return prisma.interview.findMany({
    where: { applicationId, application: { userId } },
    select: {
      id: true,
      type: true,
      typeDescription: true,
      scheduledAt: true,
      durationMinutes: true,
      location: true,
      outcome: true,
    },
    orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  });
}

export async function createInterview(
  userId: string,
  applicationId: string,
  input: InterviewInput,
): Promise<"saved" | "not-found" | "archived"> {
  if (!isUuid(applicationId)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const application = await lockApplication(tx, userId, applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";

    await tx.interview.create({
      data: { ...pickFields(input), applicationId },
    });
    return "saved";
  });
}

/** Finds an interview that may be changed, after locking its application. */
async function lockInterview(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
) {
  const where = { id, application: { userId } };
  const found = await tx.interview.findFirst({
    where,
    select: { applicationId: true },
  });
  if (!found) return "not-found";
  const application = await lockApplication(tx, userId, found.applicationId);
  if (!application) return "not-found";
  if (application.isArchived) return "archived";

  // Read again, because it can be deleted while waiting for the lock.
  return (await tx.interview.findFirst({ where })) ?? "not-found";
}

export async function updateInterview(
  userId: string,
  id: string,
  input: InterviewInput,
): Promise<"saved" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const interview = await lockInterview(tx, userId, id);
    if (typeof interview === "string") return interview;
    await tx.interview.update({ where: { id }, data: pickFields(input) });
    return "saved";
  });
}

export async function deleteInterview(
  userId: string,
  id: string,
): Promise<"deleted" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const interview = await lockInterview(tx, userId, id);
    if (typeof interview === "string") return interview;
    await tx.interview.delete({ where: { id } });
    return "deleted";
  });
}
