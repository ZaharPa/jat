import { prisma } from "@/lib/prisma";
import { isForeignKeyError } from "@/lib/prisma-errors";
import { isUuid } from "@/lib/validation/uuid";
import { isSameName, type CompanyInput } from "./company-input";

// Every function takes the signed-in user's ID and uses it in its query.
// Another user's company looks the same as one that does not exist.

/**
 * Keeps only the fields a user may set. Types are not checked at runtime, so
 * without this, extra input such as a userId could change a company's owner.
 */
function pickFields({ name, website, location, notes }: CompanyInput) {
  return { name, website, location, notes };
}

export function listCompanies(userId: string) {
  return prisma.company.findMany({
    where: { userId },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}

/**
 * Returns another of the user's companies with a matching name, or null.
 * When editing, pass the company's ID: a name that matched before the edit has
 * been warned about already, so it gives null.
 */
export async function findMatchingCompany(
  userId: string,
  name: string,
  editedId?: string,
) {
  const companies = await prisma.company.findMany({
    where: { userId },
    select: { id: true, name: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const matches = companies.filter((company) => isSameName(company.name, name));
  if (matches.some(({ id }) => id === editedId)) return null;
  return matches[0] ?? null;
}

/** Returns null if the user has no company with this ID. */
export async function getCompany(userId: string, id: string) {
  if (!isUuid(id)) return null;
  return prisma.company.findFirst({ where: { id, userId } });
}

/**
 * Counts the user's applications to this company, which block deleting it.
 * Archived ones do too.
 */
export async function countCompanyApplications(
  userId: string,
  id: string,
): Promise<{ total: number; archived: number }> {
  if (!isUuid(id)) return { total: 0, archived: 0 };
  const count = await prisma.application.count({
    where: { companyId: id, userId },
    select: { _all: true, archivedAt: true },
  });
  return { total: count._all, archived: count.archivedAt };
}

export function createCompany(userId: string, input: CompanyInput) {
  return prisma.company.create({ data: { ...pickFields(input), userId } });
}

/** Returns false, and changes nothing, if the user has no company with this ID. */
export async function updateCompany(
  userId: string,
  id: string,
  input: CompanyInput,
): Promise<boolean> {
  if (!isUuid(id)) return false;

  const { count } = await prisma.company.updateMany({
    where: { id, userId },
    data: pickFields(input),
  });
  return count > 0;
}

/** Deletes nothing if applications use the company or the user has no such one. */
export async function deleteCompany(
  userId: string,
  id: string,
): Promise<"deleted" | "in-use" | "not-found"> {
  if (!isUuid(id)) return "not-found";

  try {
    const { count } = await prisma.company.deleteMany({ where: { id, userId } });
    return count > 0 ? "deleted" : "not-found";
  } catch (error) {
    // The database checks, so an application added at this moment counts too.
    if (isForeignKeyError(error)) return "in-use";
    throw error;
  }
}
