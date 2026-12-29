import { prisma } from "@/lib/prisma";
import { isForeignKeyError } from "@/lib/prisma-errors";
import { isUuid } from "@/lib/validation/uuid";
import { isSameEmail, type ContactInput } from "./contact-input";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

/** Keeps only the fields a user may set. Types are not checked at runtime. */
function pickFields(input: ContactInput) {
  return {
    name: input.name,
    companyId: input.companyId,
    jobTitle: input.jobTitle,
    email: input.email,
    phone: input.phone,
    linkedinUrl: input.linkedinUrl,
    notes: input.notes,
  };
}

export function listContacts(userId: string) {
  return prisma.contact.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      jobTitle: true,
      email: true,
      phone: true,
      company: { select: { name: true } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}

/** Returns null if the user has no contact with this ID. */
export async function getContact(userId: string, id: string) {
  if (!isUuid(id)) return null;
  return prisma.contact.findFirst({ where: { id, userId } });
}

/**
 * Returns another of the user's contacts with a matching email, or null.
 * When editing, pass the contact's ID: an email that matched before the edit has
 * been warned about already, so it gives null.
 */
export async function findMatchingContact(
  userId: string,
  email: string,
  editedId?: string,
) {
  const contacts = await prisma.contact.findMany({
    where: { userId, email: { not: null } },
    select: { id: true, name: true, email: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const matches = contacts.filter((contact) =>
    isSameEmail(contact.email ?? "", email),
  );
  if (matches.some(({ id }) => id === editedId)) return null;
  return matches[0] ?? null;
}

/** The applications a contact is linked to, archived ones included. */
export async function listContactApplications(userId: string, id: string) {
  if (!isUuid(id)) return [];
  return prisma.application.findMany({
    where: { userId, contacts: { some: { contactId: id } } },
    select: {
      id: true,
      jobTitle: true,
      archivedAt: true,
      company: { select: { name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export async function createContact(
  userId: string,
  input: ContactInput,
): Promise<"saved" | "no-company"> {
  if (input.companyId && !isUuid(input.companyId)) return "no-company";

  try {
    await prisma.contact.create({ data: { ...pickFields(input), userId } });
    return "saved";
  } catch (error) {
    // The database refuses a company that is missing or another user's.
    if (isForeignKeyError(error)) return "no-company";
    throw error;
  }
}

export async function updateContact(
  userId: string,
  id: string,
  input: ContactInput,
): Promise<"saved" | "not-found" | "no-company"> {
  if (!isUuid(id)) return "not-found";
  if (input.companyId && !isUuid(input.companyId)) return "no-company";

  try {
    const { count } = await prisma.contact.updateMany({
      where: { id, userId },
      data: pickFields(input),
    });
    return count > 0 ? "saved" : "not-found";
  } catch (error) {
    // The database refuses a company that is missing or another user's.
    if (isForeignKeyError(error)) return "no-company";
    throw error;
  }
}

/**
 * Deletes a contact and its links. This is the one change that also reaches
 * archived applications, so the user must be told which ones first.
 */
export async function deleteContact(
  userId: string,
  id: string,
): Promise<"deleted" | "not-found"> {
  if (!isUuid(id)) return "not-found";
  const { count } = await prisma.contact.deleteMany({ where: { id, userId } });
  return count > 0 ? "deleted" : "not-found";
}
