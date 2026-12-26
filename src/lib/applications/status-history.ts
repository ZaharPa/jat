import type { ApplicationStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/validation/uuid";
import { lockApplication } from "./applications";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

type StatusChange = {
  status: ApplicationStatus;
  /** Midnight UTC on the day. Ignored if the application already has a date. */
  appliedOn?: Date | null;
};

/**
 * Changes the current status and adds its history entry: both or neither.
 * Choosing the current status saves nothing.
 */
export async function changeStatus(
  userId: string,
  id: string,
  { status, appliedOn }: StatusChange,
): Promise<"changed" | "unchanged" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    // The lock makes changes from two tabs take turns, so each entry's previous
    // status is the one it really replaced.
    const current = await lockApplication(tx, userId, id);
    if (!current) return "not-found";
    if (current.isArchived) return "archived";
    if (current.status === status) return "unchanged";

    const now = new Date();
    await tx.application.update({
      where: { id, userId },
      data: {
        status,
        appliedOn: current.hasDate ? undefined : appliedOn,
        statusHistory: {
          create: {
            previousStatus: current.status,
            newStatus: status,
            changedAt: now,
            recordedAt: now,
          },
        },
      },
    });
    return "changed";
  });
}

type PastEvent = {
  previousStatus: ApplicationStatus | null;
  newStatus: ApplicationStatus;
  changedAt: Date;
};

/** Adds an entry for something that happened earlier. Keeps the current status. */
export async function addPastEvent(
  userId: string,
  applicationId: string,
  { previousStatus, newStatus, changedAt }: PastEvent,
): Promise<"added" | "not-found" | "archived"> {
  if (!isUuid(applicationId)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const application = await lockApplication(tx, userId, applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";

    await tx.application.update({
      where: { id: applicationId, userId },
      data: {
        statusHistory: { create: { previousStatus, newStatus, changedAt } },
      },
    });
    return "added";
  });
}

/** Marks an entry as a mistake, or removes the mark. Nothing else changes. */
export async function setMistake(
  userId: string,
  entryId: string,
  isMistake: boolean,
): Promise<"saved" | "not-found" | "archived"> {
  if (!isUuid(entryId)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const entry = await tx.statusHistory.findFirst({
      where: { id: entryId, application: { userId } },
      select: { applicationId: true },
    });
    if (!entry) return "not-found";
    const application = await lockApplication(tx, userId, entry.applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";

    await tx.statusHistory.update({
      where: { id: entryId },
      data: { markedMistakeAt: isMistake ? new Date() : null },
    });
    return "saved";
  });
}

/** The newest event first. Empty if the user has no such application. */
export async function listStatusHistory(userId: string, applicationId: string) {
  if (!isUuid(applicationId)) return [];
  return prisma.statusHistory.findMany({
    where: { applicationId, application: { userId } },
    orderBy: [{ changedAt: "desc" }, { recordedAt: "desc" }, { id: "desc" }],
  });
}
