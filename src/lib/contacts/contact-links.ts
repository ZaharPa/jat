import type { Prisma } from "@/generated/prisma/client";
import { lockApplication } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isForeignKeyError, isUniqueError } from "@/lib/prisma-errors";
import { isUuid } from "@/lib/validation/uuid";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

/** The contacts linked to an application, with their roles in it. */
export async function listLinkedContacts(
  userId: string,
  applicationId: string,
) {
  if (!isUuid(applicationId)) return [];
  const links = await prisma.applicationContact.findMany({
    where: { applicationId, userId },
    select: {
      role: true,
      contact: {
        select: {
          id: true,
          name: true,
          jobTitle: true,
          email: true,
          phone: true,
          linkedinUrl: true,
          company: { select: { name: true } },
        },
      },
    },
    orderBy: [{ contact: { name: "asc" } }, { contactId: "asc" }],
  });
  return links.map(({ role, contact }) => ({ ...contact, role }));
}

/** Runs a change to an application's links, unless it is missing or archived. */
function changeLinks<T>(
  userId: string,
  applicationId: string,
  change: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T | "not-found" | "archived"> {
  return prisma.$transaction(async (tx) => {
    const application = await lockApplication(tx, userId, applicationId);
    if (!application) return "not-found";
    if (application.isArchived) return "archived";
    return change(tx);
  });
}

export async function linkContact(
  userId: string,
  applicationId: string,
  contactId: string,
  role: string | null,
): Promise<
  "saved" | "not-found" | "archived" | "no-contact" | "already-linked"
> {
  if (!isUuid(applicationId)) return "not-found";
  if (!isUuid(contactId)) return "no-contact";

  try {
    return await changeLinks(userId, applicationId, async (tx) => {
      await tx.applicationContact.create({
        data: { applicationId, contactId, userId, role },
      });
      return "saved" as const;
    });
  } catch (error) {
    if (isUniqueError(error)) return "already-linked";
    // The database refuses a contact that is missing or another user's.
    if (isForeignKeyError(error)) return "no-contact";
    throw error;
  }
}

export async function updateContactRole(
  userId: string,
  applicationId: string,
  contactId: string,
  role: string | null,
): Promise<"saved" | "not-found" | "archived" | "no-contact"> {
  if (!isUuid(applicationId)) return "not-found";
  if (!isUuid(contactId)) return "no-contact";

  return changeLinks(userId, applicationId, async (tx) => {
    const { count } = await tx.applicationContact.updateMany({
      where: { applicationId, contactId, userId },
      data: { role },
    });
    return count > 0 ? "saved" : "no-contact";
  });
}

/** Removes a contact from an application. The contact itself stays. */
export async function unlinkContact(
  userId: string,
  applicationId: string,
  contactId: string,
): Promise<"removed" | "not-found" | "archived"> {
  if (!isUuid(applicationId) || !isUuid(contactId)) return "not-found";

  return changeLinks(userId, applicationId, async (tx) => {
    const { count } = await tx.applicationContact.deleteMany({
      where: { applicationId, contactId, userId },
    });
    return count > 0 ? "removed" : "not-found";
  });
}
