import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { FORMAT_VERSION } from "./format";

// The ID keeps the order of ties the same in every file.
const OLDEST_FIRST: ({ createdAt: "asc" } | { id: "asc" })[] = [
  { createdAt: "asc" },
  { id: "asc" },
];

/**
 * Everything the user keeps in JAT, archived or not, ready to be saved as JSON.
 *
 * Fields are left out by name rather than listed, so new ones are included on
 * their own. A new kind of record must be added here: a test fails until it is.
 * src/lib/import reads the file back, and needs every new field and record too.
 */
export async function exportWorkspace(userId: string) {
  // Prisma sends a query for each kind of record. In this kind of transaction
  // they all see the same moment, so no record can point to a missing one.
  const [user] = await prisma.$transaction(
    [
      prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          name: true,
          email: true,
          timezone: true,
          preferredView: true,
          createdAt: true,
          updatedAt: true,
          companies: { omit: { userId: true }, orderBy: OLDEST_FIRST },
          contacts: { omit: { userId: true }, orderBy: OLDEST_FIRST },
          applications: {
            omit: { userId: true },
            include: {
              statusHistory: {
                omit: { applicationId: true },
                orderBy: [{ changedAt: "asc" }, { recordedAt: "asc" }, { id: "asc" }],
              },
              interviews: { omit: { applicationId: true }, orderBy: OLDEST_FIRST },
              practiceSets: { omit: { applicationId: true }, orderBy: OLDEST_FIRST },
              assessments: { omit: { applicationId: true }, orderBy: OLDEST_FIRST },
              notes: { omit: { applicationId: true }, orderBy: OLDEST_FIRST },
              contacts: {
                omit: { applicationId: true, userId: true },
                orderBy: [{ createdAt: "asc" }, { contactId: "asc" }],
              },
            },
            orderBy: OLDEST_FIRST,
          },
          reminders: { omit: { userId: true }, orderBy: OLDEST_FIRST },
        },
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );

  const { companies, contacts, applications, reminders, ...profile } = user;
  return {
    formatVersion: FORMAT_VERSION,
    exportedAt: new Date(),
    profile,
    companies,
    contacts,
    applications: applications.map((application) => ({
      ...application,
      // A date without a time, which JSON would otherwise show as midnight UTC.
      appliedOn: application.appliedOn?.toISOString().slice(0, 10) ?? null,
    })),
    reminders,
  };
}
