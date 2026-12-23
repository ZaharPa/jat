import { prisma } from "@/lib/prisma";

// Every function takes the signed-in user's ID and uses it in its query.
// Another user's company looks the same as one that does not exist.

export type CompanyInput = {
  name: string;
  website?: string | null;
  location?: string | null;
  notes?: string | null;
};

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

/** Returns null if the user has no company with this ID. */
export function getCompany(userId: string, id: string) {
  return prisma.company.findFirst({ where: { id, userId } });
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
  const { count } = await prisma.company.updateMany({
    where: { id, userId },
    data: pickFields(input),
  });
  return count > 0;
}

/** Returns false, and deletes nothing, if the user has no company with this ID. */
export async function deleteCompany(
  userId: string,
  id: string,
): Promise<boolean> {
  const { count } = await prisma.company.deleteMany({ where: { id, userId } });
  return count > 0;
}
