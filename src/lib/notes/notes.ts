import type { Prisma } from "@/generated/prisma/client";
import { lockApplication } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/validation/uuid";
import type { NoteSort } from "./note-input";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

const ORDER_BY: Record<NoteSort, Prisma.NoteOrderByWithRelationInput[]> = {
  added: [{ createdAt: "desc" }, { id: "desc" }],
  changed: [{ updatedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
};

/** Empty if the user has no such application. */
export async function listNotes(
  userId: string,
  applicationId: string,
  sort: NoteSort = "added",
) {
  if (!isUuid(applicationId)) return [];
  return prisma.note.findMany({
    where: { applicationId, application: { userId } },
    select: { id: true, text: true, createdAt: true, updatedAt: true },
    orderBy: ORDER_BY[sort],
  });
}

export async function createNote(
  userId: string,
  applicationId: string,
  text: string,
): Promise<"saved" | "not-found" | "archived"> {
  if (!isUuid(applicationId)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const application = await lockApplication(tx, userId, applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";

    // The same moment, because a later change time means the note was edited.
    const now = new Date();
    await tx.note.create({
      data: { applicationId, text, createdAt: now, updatedAt: now },
    });
    return "saved";
  });
}

/** Finds a note that may be changed, after locking its application. */
async function lockNote(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
) {
  const where = { id, application: { userId } };
  const found = await tx.note.findFirst({
    where,
    select: { applicationId: true },
  });
  if (!found) return "not-found";
  const application = await lockApplication(tx, userId, found.applicationId);
  if (!application) return "not-found";
  if (application.isArchived) return "archived";

  // Read again, because it can be changed or deleted while waiting for the lock.
  return (await tx.note.findFirst({ where })) ?? "not-found";
}

/** Saving the same text again does not count as a change. */
export async function updateNote(
  userId: string,
  id: string,
  text: string,
): Promise<"saved" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const note = await lockNote(tx, userId, id);
    if (typeof note === "string") return note;
    if (note.text !== text) {
      await tx.note.update({ where: { id }, data: { text } });
    }
    return "saved";
  });
}

export async function deleteNote(
  userId: string,
  id: string,
): Promise<"deleted" | "not-found" | "archived"> {
  if (!isUuid(id)) return "not-found";

  return prisma.$transaction(async (tx) => {
    const note = await lockNote(tx, userId, id);
    if (typeof note === "string") return note;
    await tx.note.delete({ where: { id } });
    return "deleted";
  });
}
