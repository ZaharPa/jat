import type { Prisma } from "@/generated/prisma/client";
import { lockApplication } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/validation/uuid";
import type { ReminderInput } from "./reminder-input";
import { groupReminders } from "./sections";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

/** Keeps only the fields a user may set. Types are not checked at runtime. */
function pickFields(input: ReminderInput): ReminderInput {
  return {
    text: input.text,
    dueAt: input.dueAt,
    applicationId: input.applicationId,
  };
}

async function findReminders(where: Prisma.ReminderWhereInput) {
  const reminders = await prisma.reminder.findMany({
    where,
    select: {
      id: true,
      text: true,
      dueAt: true,
      completedAt: true,
      createdAt: true,
      applicationId: true,
      application: {
        select: { jobTitle: true, company: { select: { name: true } } },
      },
    },
    // Settles ties. The sections have their own order.
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return groupReminders(reminders, new Date());
}

/** The user's reminders by section, without those of archived applications. */
export function listReminders(userId: string) {
  return findReminders({
    userId,
    OR: [{ applicationId: null }, { application: { archivedAt: null } }],
  });
}

/**
 * An application's reminders by section, also if it is archived. Empty if the
 * user has no such application.
 */
export function listApplicationReminders(
  userId: string,
  applicationId: string,
) {
  // Nothing has an ID in an empty list.
  const ids = isUuid(applicationId) ? [applicationId] : [];
  return findReminders({ userId, applicationId: { in: ids } });
}

/** Says why a reminder cannot be linked to an application, or locks it. */
async function lockNewApplication(
  tx: Prisma.TransactionClient,
  userId: string,
  id: string,
) {
  const application = isUuid(id) && (await lockApplication(tx, userId, id));
  if (!application) return "no-application";
  return application.isArchived ? "application-archived" : undefined;
}

export async function createReminder(
  userId: string,
  input: ReminderInput,
): Promise<"saved" | "no-application" | "application-archived"> {
  const { applicationId } = input;

  return prisma.$transaction(async (tx) => {
    if (applicationId !== null) {
      const problem = await lockNewApplication(tx, userId, applicationId);
      if (problem) return problem;
    }
    await tx.reminder.create({ data: { ...pickFields(input), userId } });
    return "saved";
  });
}

/**
 * Runs `change` on a reminder after locking its application, if it has one.
 * `change` must only touch reminders that match the filter it gets, and return
 * how many did, or why it changed nothing.
 */
async function changeReminder<Problem extends string>(
  userId: string,
  id: string,
  change: (
    tx: Prisma.TransactionClient,
    where: Prisma.ReminderWhereInput,
    reminder: { applicationId: string | null; completedAt: Date | null },
  ) => Promise<{ count: number } | Problem>,
): Promise<"saved" | "not-found" | "archived" | Problem> {
  if (!isUuid(id)) return "not-found";

  const result = await prisma.$transaction(async (tx) => {
    const reminder = await tx.reminder.findFirst({
      where: { id, userId },
      select: { applicationId: true, completedAt: true },
    });
    if (!reminder) return "not-found";
    const { applicationId } = reminder;
    if (applicationId !== null) {
      const application = await lockApplication(tx, userId, applicationId);
      if (!application) return "not-found";
      if (application.isArchived) return "archived";
    }
    return change(tx, { id, userId, ...reminder }, reminder);
  });

  if (typeof result === "string") return result;
  if (result.count > 0) return "saved";
  // It was deleted, completed or linked elsewhere in the meantime. Look again.
  return changeReminder(userId, id, change);
}

/** Changes the text, the deadline and the application it is for. */
export async function updateReminder(
  userId: string,
  id: string,
  input: ReminderInput,
): Promise<
  | "saved"
  | "not-found"
  | "archived"
  | "no-application"
  | "application-archived"
> {
  const { applicationId } = input;

  return changeReminder(userId, id, async (tx, where, reminder) => {
    if (applicationId !== null && applicationId !== reminder.applicationId) {
      const problem = await lockNewApplication(tx, userId, applicationId);
      if (problem) return problem;
    }
    return tx.reminder.updateMany({ where, data: pickFields(input) });
  });
}

/** Completes a reminder or reopens it. One completed already keeps its time. */
export async function setCompleted(
  userId: string,
  id: string,
  isCompleted: boolean,
): Promise<"saved" | "not-found" | "archived"> {
  return changeReminder<never>(userId, id, async (tx, where, reminder) => {
    if ((reminder.completedAt !== null) === isCompleted) return { count: 1 };
    return tx.reminder.updateMany({
      where,
      data: { completedAt: isCompleted ? new Date() : null },
    });
  });
}

export async function deleteReminder(
  userId: string,
  id: string,
): Promise<"saved" | "not-found" | "archived"> {
  return changeReminder<never>(userId, id, (tx, where) =>
    tx.reminder.deleteMany({ where }),
  );
}
