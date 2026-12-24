import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { isForeignKeyError, isMissingRecordError } from "@/lib/prisma-errors";
import { isUuid } from "@/lib/validation/uuid";
import type { ApplicationDetails, ApplicationInput } from "./application-input";
import {
  DEFAULT_QUERY,
  type ApplicationQuery,
  type ApplicationSort,
} from "./application-query";

// Every function takes the signed-in user's ID and uses it in its query. See
// "Workspace data" in README.md.

/**
 * Keeps only the details a user may set. Types are not checked at runtime. The
 * status is left out because changing it must also add a history entry.
 */
function pickDetails(input: ApplicationDetails) {
  return {
    jobTitle: input.jobTitle,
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

export const PAGE_SIZE = 25;

const ORDER_BY: Record<
  ApplicationSort,
  Prisma.ApplicationOrderByWithRelationInput
> = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  // Applications without a date come last either way.
  "applied-newest": { appliedOn: { sort: "desc", nulls: "last" } },
  "applied-oldest": { appliedOn: { sort: "asc", nulls: "last" } },
  title: { jobTitle: "asc" },
  company: { company: { name: "asc" } },
};

/** Each word must be in the job title or the company's name. */
function matchSearch(search: string): Prisma.ApplicationWhereInput[] {
  const words = search.normalize("NFC").split(/\s+/).filter(Boolean);
  return words.map((word) => {
    // Prisma leaves % and _ as they are, and PostgreSQL treats them as wildcards.
    const contains = word.replace(/[\\%_]/g, "\\$&");
    const matches = { contains, mode: "insensitive" } as const;
    return { OR: [{ jobTitle: matches }, { company: { name: matches } }] };
  });
}

/**
 * One page of the user's applications. A page past the end gives the last one,
 * because applications can be removed after a link to it was made.
 */
export async function listApplications(
  userId: string,
  query: ApplicationQuery = DEFAULT_QUERY,
) {
  const where: Prisma.ApplicationWhereInput = {
    userId,
    status: query.status || undefined,
    workArrangement: query.workArrangement || undefined,
    employmentType: query.employmentType || undefined,
    AND: matchSearch(query.search),
  };
  const total = await prisma.application.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);

  const applications = await prisma.application.findMany({
    where,
    select: {
      id: true,
      jobTitle: true,
      status: true,
      appliedOn: true,
      company: { select: { name: true } },
    },
    // The ID keeps the order of ties the same on every page.
    orderBy: [ORDER_BY[query.sort], { createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { applications, total, page, pageCount };
}

/** Returns null if the user has no application with this ID. */
export async function getApplication(userId: string, id: string) {
  if (!isUuid(id)) return null;
  return prisma.application.findFirst({
    where: { id, userId },
    include: { company: { select: { name: true } } },
  });
}

/** Returns the ID of the chosen company, after creating it if it is new. */
async function resolveCompany(
  tx: Prisma.TransactionClient,
  userId: string,
  company: ApplicationDetails["company"],
): Promise<string> {
  if ("id" in company) return company.id;
  const { id } = await tx.company.create({
    data: { name: company.newName, userId },
  });
  return id;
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
      const companyId = await resolveCompany(tx, userId, company);
      const now = new Date();

      return tx.application.create({
        data: {
          ...pickDetails(input),
          status: input.status,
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

/**
 * Changes everything except the status and, if asked for, creates a new company:
 * both or neither.
 */
export async function updateApplication(
  userId: string,
  id: string,
  input: ApplicationDetails,
): Promise<"updated" | "not-found" | "no-company"> {
  const { company } = input;
  if (!isUuid(id)) return "not-found";
  if ("id" in company && !isUuid(company.id)) return "no-company";

  try {
    await prisma.$transaction(async (tx) => {
      const companyId = await resolveCompany(tx, userId, company);
      // Fails if the user has no such application, which undoes the new company.
      await tx.application.update({
        where: { id, userId },
        data: { ...pickDetails(input), companyId },
      });
    });
    return "updated";
  } catch (error) {
    if (isMissingRecordError(error)) return "not-found";
    // The database refuses a company that is missing or another user's.
    if (isForeignKeyError(error)) return "no-company";
    throw error;
  }
}
