import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createApplication,
  deleteApplication,
  setArchived,
} from "@/lib/applications/applications";
import type { InterviewInput } from "@/lib/interviews/interview-input";
import {
  createInterview,
  deleteInterview,
  listInterviews,
  updateInterview,
} from "@/lib/interviews/interviews";
import { prisma } from "@/lib/prisma";

const input: InterviewInput = {
  type: "TECHNICAL",
  typeDescription: null,
  scheduledAt: new Date("2026-07-20T07:15:00Z"),
  durationMinutes: null,
  location: null,
  outcome: "PENDING",
};
const full: InterviewInput = {
  type: "OTHER",
  typeDescription: "System design",
  scheduledAt: new Date("2026-08-01T10:00:00Z"),
  durationMinutes: 90,
  location: "https://meet.example.com/abc",
  outcome: "PASSED",
};

let adaId: string;
let graceId: string;
let applicationId: string;

const findStored = () =>
  prisma.interview.findMany({ orderBy: { id: "asc" } });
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

/** Adds an interview and returns its ID. */
const seedInterview = async (changes: Partial<InterviewInput> = {}) =>
  (
    await prisma.interview.create({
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

it("adds, changes and deletes interviews without touching the application", async () => {
  const before = await findApplication();
  const other = await seedInterview();

  expect(await createInterview(adaId, applicationId, full)).toBe("saved");
  const [added] = await listInterviews(adaId, applicationId);
  expect(added).toEqual({ id: expect.any(String), ...full });

  const changed = { ...input, outcome: "FAILED" } as const;
  expect(await updateInterview(adaId, added.id, changed)).toBe("saved");
  expect(await listInterviews(adaId, applicationId)).toEqual(
    expect.arrayContaining([
      { id: added.id, ...changed },
      { id: other, ...input },
    ]),
  );

  expect(await deleteInterview(adaId, added.id)).toBe("deleted");
  expect((await findStored()).map(({ id }) => id)).toEqual([other]);
  expect(await deleteInterview(adaId, added.id)).toBe("not-found");
  expect(await updateInterview(adaId, added.id, full)).toBe("not-found");
  expect(await findApplication()).toEqual(before);
});

it("lists the latest interview first, whenever it was added", async () => {
  const middle = await seedInterview({ scheduledAt: new Date("2026-02-02") });
  const latest = await seedInterview({ scheduledAt: new Date("2026-03-03") });
  const first = await seedInterview({ scheduledAt: new Date("2026-01-01") });

  const interviews = await listInterviews(adaId, applicationId);
  expect(interviews.map(({ id }) => id)).toEqual([latest, middle, first]);
});

it("does not let extra input move an interview to another application", async () => {
  const other = await addApplication(graceId);
  const id = await seedInterview();
  const extra = { ...full, applicationId: other };

  await updateInterview(adaId, id, extra);
  await createInterview(adaId, applicationId, extra);
  expect(await listInterviews(adaId, applicationId)).toHaveLength(2);
  expect(await listInterviews(graceId, other)).toEqual([]);
});

it("shows an archived application's interviews, but changes none until it is restored", async () => {
  const id = await seedInterview();
  const changes = {
    create: () => createInterview(adaId, applicationId, full),
    update: () => updateInterview(adaId, id, full),
    delete: () => deleteInterview(adaId, id),
  };
  await setArchived(adaId, applicationId, true);
  const before = await findStored();

  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).toBe("archived");
  }
  expect(await findStored()).toEqual(before);
  expect(await listInterviews(adaId, applicationId)).toHaveLength(1);

  await setArchived(adaId, applicationId, false);
  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).not.toBe("archived");
  }
  expect(await findStored()).toHaveLength(1);
});

it("saves nothing when the interview is deleted or archived while the change waits", async () => {
  const id = await seedInterview();
  /** Starts an edit while `work` holds the application's lock. */
  const editDuring = async (work: "delete" | "archive") => {
    let edit: Promise<string> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: applicationId },
        data: { archivedAt: work === "archive" ? new Date() : null },
      });
      edit = updateInterview(adaId, id, full);
      // Long enough for the edit to reach the database and wait there.
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (work === "delete") await tx.interview.delete({ where: { id } });
    });
    return edit;
  };

  expect(await editDuring("archive")).toBe("archived");
  expect(await findStored()).toMatchObject([input]);
  expect(await editDuring("delete")).toBe("not-found");
  expect(await findStored()).toEqual([]);
});

it("deletes interviews with their application only", async () => {
  const other = await addApplication(adaId);
  await createInterview(adaId, other, full);
  await seedInterview();

  await deleteApplication(adaId, applicationId);
  expect(await findStored()).toMatchObject([full]);
});

it("hides another user's interviews like ones that do not exist", async () => {
  const id = await seedInterview();
  const before = await findStored();

  for (const hidden of [applicationId, randomUUID(), "wrong"]) {
    expect(await listInterviews(graceId, hidden)).toEqual([]);
    expect(await createInterview(graceId, hidden, full)).toBe("not-found");
  }
  for (const hidden of [id, randomUUID(), "wrong"]) {
    expect(await updateInterview(graceId, hidden, full)).toBe("not-found");
    expect(await deleteInterview(graceId, hidden)).toBe("not-found");
  }
  expect(await findStored()).toEqual(before);
});
