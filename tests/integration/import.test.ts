import { afterAll, beforeEach, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { deleteApplication, setArchived } from "@/lib/applications/applications";
import { exportWorkspace } from "@/lib/export/export-workspace";
import { importWorkspace } from "@/lib/import/import-workspace";
import { readFile } from "@/lib/import/read-file";
import { prisma } from "@/lib/prisma";
import { createFullWorkspace } from "../support/full-workspace";

const NOTHING = {
  applications: 0,
  companies: 0,
  contacts: 0,
  interviews: 0,
  assessments: 0,
  notes: 0,
  practiceSets: 0,
  links: 0,
  reminders: 0,
};
/** Everything in the workspace that createFullWorkspace makes. */
const ALL = Object.fromEntries(Object.keys(NOTHING).map((kind) => [kind, 1]));

let adaId: string;

const readExport = async (userId: string) =>
  JSON.parse(JSON.stringify(await exportWorkspace(userId)));

async function load(userId: string, file: unknown) {
  const { data, error } = readFile(JSON.stringify(file));
  if (!data) throw new Error(error);
  return importWorkspace(userId, data);
}

async function createUser(name: string) {
  const { id } = await prisma.user.create({
    data: { name, email: `${name}@example.com` },
  });
  return id;
}

/** Every row that belongs to a workspace, as text. */
async function readDatabase() {
  const tables: Record<string, string[]> = {};
  for (const table of Object.keys(Prisma.ModelName)) {
    const rows = await prisma.$queryRawUnsafe<{ row: string }[]>(
      `SELECT to_jsonb(t)::text AS row FROM "${table}" t ORDER BY 1`,
    );
    tables[table] = rows.map(({ row }) => row);
  }
  return tables;
}

/** Without what differs between copies: IDs of history entries and sets. */
function withoutPartIds({ applications, companies, contacts, reminders }: Awaited<
  ReturnType<typeof readExport>
>) {
  const drop = (parts: object[]) => parts.map((part) => ({ ...part, id: null }));
  return {
    companies,
    contacts,
    reminders,
    applications: applications.map(
      (application: { statusHistory: object[]; practiceSets: object[] }) => ({
        ...application,
        statusHistory: drop(application.statusHistory),
        practiceSets: drop(application.practiceSets),
      }),
    ),
  };
}

async function clear() {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
}

beforeEach(async () => {
  await clear();
  adaId = await createFullWorkspace("ada");
});

afterAll(async () => {
  await clear();
  await prisma.$disconnect();
});

// createFullWorkspace fills every field, and the test of the export checks that
// they are all in the file. So this fails for a new field until it is read back.
it("brings back everything, exactly as it was", async () => {
  const file = await readExport(adaId);
  await prisma.user.delete({ where: { id: adaId } });
  const newId = await createUser("ada");

  expect(await load(newId, file)).toEqual({ added: ALL, leftOut: 0 });

  const after = await readExport(newId);
  expect(withoutPartIds(after)).toEqual(withoutPartIds(file));
  // The account itself does not change.
  expect(after.profile).toMatchObject({ timezone: null, preferredView: "TABLE" });
});

it("changes nothing when everything is there", async () => {
  const file = await readExport(adaId);
  await prisma.company.updateMany({ data: { name: "Renamed" } });
  await prisma.application.updateMany({ data: { status: "OFFER" } });
  const before = await readDatabase();

  expect(await load(adaId, file)).toEqual({ added: NOTHING, leftOut: 0 });
  expect(await readDatabase()).toEqual(before);
});

it("brings back a deleted application and links it to what is there", async () => {
  const file = await readExport(adaId);
  await deleteApplication(adaId, file.applications[0].id);

  expect(await load(adaId, file)).toEqual({
    added: { ...ALL, companies: 0, contacts: 0 },
    leftOut: 0,
  });
  expect(withoutPartIds(await readExport(adaId))).toEqual(withoutPartIds(file));
});

it("adds missing records to a current application, but no history", async () => {
  const file = await readExport(adaId);
  const [{ id }] = file.applications;
  await setArchived(adaId, id, false);
  await prisma.note.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.practiceSet.deleteMany();
  await prisma.reminder.deleteMany();
  await prisma.applicationContact.deleteMany();
  await prisma.statusHistory.deleteMany();

  expect(await load(adaId, file)).toEqual({
    added: { ...ALL, applications: 0, companies: 0, contacts: 0 },
    leftOut: 0,
  });
  const after = await readExport(adaId);
  expect(after.applications[0]).toMatchObject({
    archivedAt: null,
    statusHistory: [],
    notes: file.applications[0].notes,
  });
});

it("adds nothing to an archived application", async () => {
  const file = await readExport(adaId);
  await prisma.note.deleteMany();
  await prisma.reminder.deleteMany();
  await prisma.applicationContact.deleteMany();
  await prisma.practiceSet.deleteMany();
  const before = await readDatabase();

  expect(await load(adaId, file)).toEqual({ added: NOTHING, leftOut: 4 });
  expect(await readDatabase()).toEqual(before);
});

it("keeps newer practice questions", async () => {
  const file = await readExport(adaId);
  await prisma.application.updateMany({ data: { archivedAt: null } });
  await prisma.practiceSet.deleteMany();
  const newer = await prisma.practiceSet.create({
    data: { applicationId: file.applications[0].id, type: "TECHNICAL", questions: [] },
  });

  expect(await load(adaId, file)).toEqual({ added: NOTHING, leftOut: 0 });
  expect(await prisma.practiceSet.findMany()).toEqual([newer]);
});

it("copies another user's file without touching that user's records", async () => {
  const file = await readExport(adaId);
  const graceId = await createUser("grace");

  expect(await load(graceId, file)).toEqual({ added: ALL, leftOut: 0 });
  expect(await readExport(adaId)).toEqual({
    ...file,
    exportedAt: expect.any(String),
  });

  const copy = await readExport(graceId);
  const [application] = copy.applications;
  expect(application.id).not.toBe(file.applications[0].id);
  expect(application).toMatchObject({
    companyId: copy.companies[0].id,
    contacts: [{ contactId: copy.contacts[0].id }],
    notes: [{ text: "**Bold** note" }],
  });
  expect(copy.reminders[0].applicationId).toBe(application.id);

  // The copy is recognised, whether from the first file or from its own.
  expect(await load(graceId, file)).toEqual({ added: NOTHING, leftOut: 0 });
  expect(await load(graceId, copy)).toEqual({ added: NOTHING, leftOut: 0 });
});

it("adds things once when a file is loaded twice at the same moment", async () => {
  const file = await readExport(adaId);
  const graceId = await createUser("grace");
  const results = await Promise.all([load(graceId, file), load(graceId, file)]);
  expect(results).toContainEqual({ added: ALL, leftOut: 0 });
  expect(results).toContainEqual({ added: NOTHING, leftOut: 0 });
});

it("loads a file with as many records as fit", async () => {
  const at = new Date().toISOString();
  const companies = Array.from({ length: 24_000 }, (_, index) => ({
    id: crypto.randomUUID(),
    name: `C${index}`,
    createdAt: at,
    updatedAt: at,
  }));
  const file = { formatVersion: 1, companies };
  const graceId = await createUser("grace");

  expect(await load(graceId, file)).toMatchObject({ added: { companies: 24_000 } });
  expect(await load(graceId, file)).toEqual({ added: NOTHING, leftOut: 0 });
}, 60_000);
