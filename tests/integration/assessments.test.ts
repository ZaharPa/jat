import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createApplication,
  deleteApplication,
  setArchived,
} from "@/lib/applications/applications";
import type { AssessmentInput } from "@/lib/assessments/assessment-input";
import {
  createAssessment,
  deleteAssessment,
  listAssessments,
  updateAssessment,
} from "@/lib/assessments/assessments";
import { prisma } from "@/lib/prisma";

const input: AssessmentInput = {
  type: "TAKE_HOME",
  typeDescription: null,
  deadline: null,
  status: "PENDING",
};
const full: AssessmentInput = {
  type: "OTHER",
  typeDescription: "Language test",
  deadline: new Date("2026-08-01T10:00:00Z"),
  status: "PASSED",
};

let adaId: string;
let graceId: string;
let applicationId: string;

const findStored = () =>
  prisma.assessment.findMany({ orderBy: { id: "asc" } });
const findApplication = () =>
  prisma.application.findUnique({
    where: { id: applicationId },
    include: { statusHistory: true },
  });
const addApplication = async (userId: string) =>
  (await createApplication(userId, {
    company: { newName: "Acme" },
    jobTitle: "Developer",
    status: "SAVED",
  }))!.id;

/** Adds an assessment and returns its ID. */
const seedAssessment = async (
  changes: Partial<AssessmentInput & { createdAt: Date }> = {},
) =>
  (
    await prisma.assessment.create({
      data: { ...input, ...changes, applicationId },
    })
  ).id;

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
  applicationId = await addApplication(adaId);
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("adds, changes and deletes assessments without touching the application", async () => {
  const before = await findApplication();
  const other = await seedAssessment();

  expect(await createAssessment(adaId, applicationId, full)).toBe("saved");
  const [added] = await listAssessments(adaId, applicationId);
  expect(added).toEqual({ id: expect.any(String), ...full });

  const changed = { ...input, status: "FAILED" } as const;
  expect(await updateAssessment(adaId, added.id, changed)).toBe("saved");
  expect(await listAssessments(adaId, applicationId)).toEqual(
    expect.arrayContaining([
      { id: added.id, ...changed },
      { id: other, ...input },
    ]),
  );

  expect(await deleteAssessment(adaId, added.id)).toBe("deleted");
  expect((await findStored()).map(({ id }) => id)).toEqual([other]);
  expect(await deleteAssessment(adaId, added.id)).toBe("not-found");
  expect(await updateAssessment(adaId, added.id, full)).toBe("not-found");
  expect(await findApplication()).toEqual(before);
});

it("lists the latest deadline first, then the newest without one", async () => {
  const older = await seedAssessment({ createdAt: new Date("2026-05-01") });
  const newer = await seedAssessment({ createdAt: new Date("2026-05-02") });
  const first = await seedAssessment({ deadline: new Date("2026-01-01") });
  const latest = await seedAssessment({ deadline: new Date("2026-03-03") });
  const middle = await seedAssessment({ deadline: new Date("2026-02-02") });

  const assessments = await listAssessments(adaId, applicationId);
  expect(assessments.map(({ id }) => id)).toEqual([
    latest,
    middle,
    first,
    newer,
    older,
  ]);
});

it("does not let extra input move an assessment to another application", async () => {
  const other = await addApplication(graceId);
  const id = await seedAssessment();
  const extra = { ...full, applicationId: other };

  await updateAssessment(adaId, id, extra);
  await createAssessment(adaId, applicationId, extra);
  expect(await listAssessments(adaId, applicationId)).toHaveLength(2);
  expect(await listAssessments(graceId, other)).toEqual([]);
});

it("shows an archived application's assessments, but changes none until it is restored", async () => {
  const id = await seedAssessment();
  const changes = {
    create: () => createAssessment(adaId, applicationId, full),
    update: () => updateAssessment(adaId, id, full),
    delete: () => deleteAssessment(adaId, id),
  };
  await setArchived(adaId, applicationId, true);
  const before = await findStored();

  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).toBe("archived");
  }
  expect(await findStored()).toEqual(before);
  expect(await listAssessments(adaId, applicationId)).toHaveLength(1);

  await setArchived(adaId, applicationId, false);
  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).not.toBe("archived");
  }
  expect(await findStored()).toHaveLength(1);
});

it("saves nothing when the assessment is deleted or archived while the change waits", async () => {
  const id = await seedAssessment();
  /** Starts an edit while `work` holds the application's lock. */
  const editDuring = async (work: "delete" | "archive") => {
    let edit: Promise<string> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: applicationId },
        data: { archivedAt: work === "archive" ? new Date() : null },
      });
      edit = updateAssessment(adaId, id, full);
      // Long enough for the edit to reach the database and wait there.
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (work === "delete") await tx.assessment.delete({ where: { id } });
    });
    return edit;
  };

  expect(await editDuring("archive")).toBe("archived");
  expect(await findStored()).toMatchObject([input]);
  expect(await editDuring("delete")).toBe("not-found");
  expect(await findStored()).toEqual([]);
});

it("deletes assessments with their application only", async () => {
  const other = await addApplication(adaId);
  await createAssessment(adaId, other, full);
  await seedAssessment();

  await deleteApplication(adaId, applicationId);
  expect(await findStored()).toMatchObject([full]);
});

it("hides another user's assessments like ones that do not exist", async () => {
  const id = await seedAssessment();
  const before = await findStored();

  for (const hidden of [applicationId, randomUUID(), "wrong"]) {
    expect(await listAssessments(graceId, hidden)).toEqual([]);
    expect(await createAssessment(graceId, hidden, full)).toBe("not-found");
  }
  for (const hidden of [id, randomUUID(), "wrong"]) {
    expect(await updateAssessment(graceId, hidden, full)).toBe("not-found");
    expect(await deleteAssessment(graceId, hidden)).toBe("not-found");
  }
  expect(await findStored()).toEqual(before);
});
