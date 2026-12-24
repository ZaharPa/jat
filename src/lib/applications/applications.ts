import { prisma } from "@/lib/prisma";
import { isForeignKeyError } from "@/lib/prisma-errors";
import { isUuid } from "@/lib/validation/uuid";
import type { ApplicationInput } from "./application-input";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

/** Keeps only the fields a user may set. Types are not checked at runtime. */
function pickFields(input: ApplicationInput) {
  return {
    jobTitle: input.jobTitle,
    status: input.status,
    jobUrl: input.jobUrl,
    jobDescription: input.jobDescription,
    location: input.location,
    workArrangement: input.workArrangement,
    employmentType: input.employmentType,
    salaryMin: input.salaryMin,
    salaryMax: input.salaryMax,
    salaryCurrency: input.salaryCurrency,
    salaryPeriod: input.salaryPeriod,
    appliedOn: input.appliedOn,
  };
}

/** The newest first. */
export function listApplications(userId: string) {
  return prisma.application.findMany({
    where: { userId },
    select: {
      id: true,
      jobTitle: true,
      status: true,
      appliedOn: true,
      company: { select: { name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

/**
 * Saves an application, its first history entry and, if asked for, its new
 * company: all of them or none. Returns null, and saves nothing, if the user has
 * no company with the given ID.
 */
export async function createApplication(
  userId: string,
  input: ApplicationInput,
) {
  const { company } = input;
  if ("id" in company && !isUuid(company.id)) return null;

  try {
    return await prisma.$transaction(async (tx) => {
      const companyId =
        "id" in company
          ? company.id
          : (await tx.company.create({ data: { name: company.newName, userId } }))
              .id;
      const now = new Date();

      return tx.application.create({
        data: {
          ...pickFields(input),
          userId,
          companyId,
          statusHistory: {
            create: { newStatus: input.status, changedAt: now, recordedAt: now },
          },
        },
      });
    });
  } catch (error) {
    // The database refuses a company that is missing or another user's.
    if (isForeignKeyError(error)) return null;
    throw error;
  }
}
