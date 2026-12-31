import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { pickDetails } from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import { isForeignKeyError, isUniqueError } from "@/lib/prisma-errors";
import type { DataFile } from "./read-file";

export type ImportCounts = {
  applications: number;
  companies: number;
  contacts: number;
  interviews: number;
  assessments: number;
  notes: number;
  practiceSets: number;
  /** Contacts linked to applications. */
  links: number;
  reminders: number;
};

export type ImportResult = {
  added: ImportCounts;
  /** Records left out because their application is archived in JAT. */
  leftOut: number;
};

/** The ID a record from the file has in JAT, and whether it must be added. */
type Target = { id: string; isNew: boolean };

/**
 * Adds the records of a file that the user does not have: all of them or none.
 * Never changes or deletes what is there. A record is recognised by its ID, so
 * loading a file again adds nothing. Returns "conflict" if the user's data
 * changed at the same moment in a way that got in between.
 */
export async function importWorkspace(
  userId: string,
  file: DataFile,
): Promise<ImportResult | "conflict"> {
  try {
    return await prisma.$transaction((tx) => addMissing(tx, userId, file), {
      // A large file takes longer than the usual 5 seconds.
      timeout: 60_000,
    });
  } catch (error) {
    if (isForeignKeyError(error) || isUniqueError(error)) return "conflict";
    throw error;
  }
}

async function addMissing(
  tx: Prisma.TransactionClient,
  userId: string,
  file: DataFile,
): Promise<ImportResult> {
  // Makes loading a file twice at once, as with a double click, take turns.
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
  // As lockApplication() does for one: records are about to be added to them.
  const current = await tx.$queryRaw<{ id: string; isArchived: boolean }[]>`
    SELECT "id", "archivedAt" IS NOT NULL AS "isArchived"
    FROM "Application" WHERE "userId" = ${userId}::uuid
    ORDER BY "id" FOR UPDATE`;
  const archived = new Set(
    current.filter(({ isArchived }) => isArchived).map(({ id }) => id),
  );

  const resolve = (table: Table, records: { id: string }[]) =>
    resolveIds(tx, userId, table, records);
  const companies = await resolve("Company", file.companies);
  const contacts = await resolve("Contact", file.contacts);
  const applications = await resolve("Application", file.applications);

  const newCompanies = file.companies.flatMap((company) => {
    const { id, isNew } = companies.get(company.id)!;
    return isNew ? [{ ...company, id, userId }] : [];
  });
  const newContacts = file.contacts.flatMap((contact) => {
    const { id, isNew } = contacts.get(contact.id)!;
    const companyId = contact.companyId && companies.get(contact.companyId)!.id;
    return isNew ? [{ ...contact, id, companyId, userId }] : [];
  });
  const newApplications = file.applications.flatMap((application) => {
    const { id, isNew } = applications.get(application.id)!;
    if (!isNew) return [];
    const { input, archivedAt, createdAt, updatedAt } = application;
    const companyId = companies.get(application.companyId)!.id;
    return [
      {
        ...pickDetails(input),
        status: input.status,
        id,
        companyId,
        userId,
        archivedAt,
        createdAt,
        updatedAt,
      },
    ];
  });
  // Only with its application: entries say how the current status came about,
  // and the status of an application that is already there does not change.
  const newHistory = file.applications.flatMap((application) => {
    const { id, isNew } = applications.get(application.id)!;
    if (!isNew) return [];
    return application.statusHistory.map((entry) => ({ ...entry, applicationId: id }));
  });

  // Everything else that belongs to an application is also added to one that is
  // already there, unless it is archived.
  let leftOut = 0;
  const keepAllowed = <T extends { applicationId: string | null }>(records: T[]) => {
    const allowed = records.filter(
      ({ applicationId }) => !applicationId || !archived.has(applicationId),
    );
    leftOut += records.length - allowed.length;
    return allowed;
  };
  const listMissing = async <T extends { id: string }>(
    table: Table,
    getRecords: (application: DataFile["applications"][number]) => T[],
  ) => {
    const targets = await resolve(table, file.applications.flatMap(getRecords));
    return keepAllowed(
      file.applications.flatMap((application) => {
        const applicationId = applications.get(application.id)!.id;
        return getRecords(application).flatMap((record) => {
          const { id, isNew } = targets.get(record.id)!;
          return isNew ? [{ ...record, id, applicationId }] : [];
        });
      }),
    );
  };
  const interviews = await listMissing("Interview", (a) => a.interviews);
  const assessments = await listMissing("Assessment", (a) => a.assessments);
  const notes = await listMissing("Note", (a) => a.notes);

  const reminderIds = await resolve("Reminder", file.reminders);
  const reminders = keepAllowed(
    file.reminders.flatMap((reminder) => {
      const { id, isNew } = reminderIds.get(reminder.id)!;
      const applicationId =
        reminder.applicationId && applications.get(reminder.applicationId)!.id;
      return isNew ? [{ ...reminder, id, applicationId, userId }] : [];
    }),
  );

  // An application has one set for each type and one link for each contact.
  const currentSets = await tx.practiceSet.findMany({
    where: { application: { userId } },
    select: { applicationId: true, type: true },
  });
  const currentLinks = await tx.applicationContact.findMany({
    where: { userId },
    select: { applicationId: true, contactId: true },
  });
  const taken = new Set([
    ...currentSets.map((set) => `${set.applicationId} ${set.type}`),
    ...currentLinks.map((link) => `${link.applicationId} ${link.contactId}`),
  ]);
  const practiceSets = keepAllowed(
    file.applications.flatMap((application) => {
      const applicationId = applications.get(application.id)!.id;
      return application.practiceSets
        .filter(({ type }) => !taken.has(`${applicationId} ${type}`))
        .map((set) => ({ ...set, applicationId }));
    }),
  );
  const links = keepAllowed(
    file.applications.flatMap((application) => {
      const applicationId = applications.get(application.id)!.id;
      return application.links
        .map((link) => ({
          ...link,
          applicationId,
          contactId: contacts.get(link.contactId)!.id,
          userId,
        }))
        .filter(({ contactId }) => !taken.has(`${applicationId} ${contactId}`));
    }),
  );

  await tx.company.createMany({ data: newCompanies });
  await tx.contact.createMany({ data: newContacts });
  await tx.application.createMany({ data: newApplications });
  await tx.statusHistory.createMany({ data: newHistory });
  await tx.interview.createMany({ data: interviews });
  await tx.assessment.createMany({ data: assessments });
  await tx.note.createMany({ data: notes });
  await tx.practiceSet.createMany({ data: practiceSets });
  await tx.applicationContact.createMany({ data: links });
  await tx.reminder.createMany({ data: reminders });

  return {
    added: {
      applications: newApplications.length,
      companies: newCompanies.length,
      contacts: newContacts.length,
      interviews: interviews.length,
      assessments: assessments.length,
      notes: notes.length,
      practiceSets: practiceSets.length,
      links: links.length,
      reminders: reminders.length,
    },
    leftOut,
  };
}

type Table =
  | "Company"
  | "Contact"
  | "Application"
  | "Reminder"
  | "Interview"
  | "Assessment"
  | "Note";

/**
 * Decides what ID each record of the file gets. It keeps its own, so that a file
 * can go from one copy of JAT to another and back without doubling anything. If
 * another user has that ID, because the file came from their account, the record
 * gets one made from it and this user's ID: the same one every time.
 */
async function resolveIds(
  tx: Prisma.TransactionClient,
  userId: string,
  table: Table,
  records: { id: string }[],
): Promise<Map<string, Target>> {
  const copyIds = new Map(records.map(({ id }) => [id, getCopyId(userId, id)]));
  const owners = await findOwners(tx, table, [
    ...copyIds.keys(),
    ...copyIds.values(),
  ]);

  return new Map(
    [...copyIds].map(([id, copyId]): [string, Target] => {
      if (owners.get(id) === userId) return [id, { id, isNew: false }];
      if (owners.has(copyId)) return [id, { id: copyId, isNew: false }];
      return [id, { id: owners.has(id) ? copyId : id, isNew: true }];
    }),
  );
}

/**
 * The one place that looks at IDs of all users. Never tell the user whose they
 * are, or that they are taken.
 */
async function findOwners(
  tx: Prisma.TransactionClient,
  table: Table,
  ids: string[],
): Promise<Map<string, string>> {
  const where = { id: { in: ids } };
  const direct = { where, select: { id: true, userId: true } };
  const throughApplication = {
    where,
    select: { id: true, application: { select: { userId: true } } },
  };
  const find = {
    Company: () => tx.company.findMany(direct),
    Contact: () => tx.contact.findMany(direct),
    Application: () => tx.application.findMany(direct),
    Reminder: () => tx.reminder.findMany(direct),
    Interview: () => tx.interview.findMany(throughApplication),
    Assessment: () => tx.assessment.findMany(throughApplication),
    Note: () => tx.note.findMany(throughApplication),
  }[table];
  const rows: ({ id: string } & (
    | { userId: string }
    | { application: { userId: string } }
  ))[] = await find();
  return new Map(
    rows.map((row) => [
      row.id,
      "userId" in row ? row.userId : row.application.userId,
    ]),
  );
}

/** Always gives the same ID for the same user and record. */
function getCopyId(userId: string, id: string): string {
  const bytes = createHash("sha256").update(`${userId} ${id}`).digest();
  // Version 8 is for IDs made in an application's own way.
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return bytes
    .toString("hex", 0, 16)
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
