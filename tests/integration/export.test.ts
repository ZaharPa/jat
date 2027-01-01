import { afterAll, beforeEach, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { exportWorkspace } from "@/lib/export/export-workspace";
import { prisma } from "@/lib/prisma";
import { createFullWorkspace } from "../support/full-workspace";

// Tables that are not part of the workspace: signing in, and usage limits.
const NOT_EXPORTED = [
  "Account",
  "AiRequest",
  "OpenedLink",
  "RateLimit",
  "Session",
  "Verification",
];

const SECRETS = ["secret-hash", "secret-token", "secret-browser"];

let adaId: string;
let graceId: string;

/** The file as a program would read it. */
const readExport = async (userId: string) =>
  JSON.parse(JSON.stringify(await exportWorkspace(userId)));

beforeEach(async () => {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  adaId = await createFullWorkspace("ada");
  graceId = await createFullWorkspace("grace");
});

afterAll(async () => {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("includes every kind of record with every field", async () => {
  const file = await readExport(adaId);
  const [application] = file.applications;
  const exported: Record<string, Record<string, unknown>[]> = {
    User: [file.profile],
    Company: file.companies,
    Contact: file.contacts,
    Application: file.applications,
    StatusHistory: application.statusHistory,
    Interview: application.interviews,
    PracticeSet: application.practiceSets,
    Assessment: application.assessments,
    Note: application.notes,
    ApplicationContact: application.contacts,
    Reminder: file.reminders,
  };
  // The place in the file already tells whose record it is.
  const leftOut: Record<string, string[]> = {
    // JAT does not use the image, and nobody can sign in before confirming. A
    // demo's end is of no use in a file.
    User: ["id", "image", "emailVerified", "demoExpiresAt"],
    Company: ["userId"],
    Contact: ["userId"],
    Application: ["userId"],
    StatusHistory: ["applicationId"],
    Interview: ["applicationId"],
    PracticeSet: ["applicationId"],
    Assessment: ["applicationId"],
    Note: ["applicationId"],
    ApplicationContact: ["applicationId", "userId"],
    Reminder: ["userId"],
  };

  // Fails for a new table until it is exported here or listed as left out.
  expect([...Object.keys(exported), ...NOT_EXPORTED].sort()).toEqual(
    Object.keys(Prisma.ModelName).sort(),
  );
  for (const [model, records] of Object.entries(exported)) {
    expect(records, model).toHaveLength(1);
    const enumName = `${model}ScalarFieldEnum` as keyof typeof Prisma;
    const fields = Object.keys(Prisma[enumName] as object);
    for (const field of fields.filter((name) => !leftOut[model].includes(name))) {
      expect(records[0][field], `${model}.${field}`).not.toBeNull();
      expect(records[0], `${model}.${field}`).toHaveProperty(field);
    }
  }
});

it("keeps values exact and links between records", async () => {
  const file = await readExport(adaId);
  const [application] = file.applications;

  expect(file).toMatchObject({
    formatVersion: 1,
    exportedAt: expect.stringMatching(/^\d{4}-.*Z$/),
    profile: { name: "ada", email: "ada@example.com", timezone: "Europe/Kyiv" },
    companies: [{ notes: "Їжак 🦔" }],
  });
  expect(application).toMatchObject({
    companyId: file.companies[0].id,
    jobDescription: 'Line 1\nLine "2"',
    salaryMin: "1234.5",
    salaryMax: "9999999999.99",
    appliedOn: "2026-02-28",
    archivedAt: "2026-03-01T10:00:00.000Z",
    contacts: [{ contactId: file.contacts[0].id, role: "Recruiter" }],
    practiceSets: [
      { questions: [{ question: "Why?", answerTips: "Because", quote: null }] },
    ],
  });
  expect(file.contacts[0].companyId).toBe(file.companies[0].id);
  expect(file.reminders[0].applicationId).toBe(application.id);
});

it("contains nothing of another user, and no secrets", async () => {
  const text = JSON.stringify(await exportWorkspace(adaId));
  expect(text).not.toContain("grace");
  expect(text).not.toContain(graceId);
  for (const secret of SECRETS) expect(text).not.toContain(secret);
});

it("exports current applications, independent reminders and an empty workspace", async () => {
  await prisma.application.updateMany({
    where: { userId: adaId },
    data: { archivedAt: null, appliedOn: null },
  });
  await prisma.reminder.create({ data: { userId: adaId, text: "On its own" } });
  const file = await readExport(adaId);
  expect(file.applications).toMatchObject([{ archivedAt: null, appliedOn: null }]);
  expect(file.reminders[1]).toMatchObject({ text: "On its own", applicationId: null });

  const { id } = await prisma.user.create({
    data: { name: "new", email: "new@example.com" },
  });
  expect(await readExport(id)).toMatchObject({
    companies: [],
    contacts: [],
    applications: [],
    reminders: [],
  });
});
