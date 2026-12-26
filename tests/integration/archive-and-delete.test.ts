import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_QUERY } from "@/lib/applications/application-query";
import {
  createApplication,
  deleteApplication,
  listApplications,
  setArchived,
  updateApplication,
} from "@/lib/applications/applications";
import {
  addPastEvent,
  changeStatus,
  setMistake,
} from "@/lib/applications/status-history";
import { listCompanies } from "@/lib/companies/companies";
import { prisma } from "@/lib/prisma";

let adaId: string;
let graceId: string;
let id: string;
let otherId: string;

const findStored = (storedId = id) =>
  prisma.application.findUnique({
    where: { id: storedId },
    include: { statusHistory: { orderBy: { id: "asc" } } },
  });
const listIds = async (show: "current" | "archived", userId = adaId) => {
  const query = { ...DEFAULT_QUERY, show };
  const { applications } = await listApplications(userId, query);
  return applications.map((application) => application.id);
};
const add = async (jobTitle: string) =>
  (await createApplication(adaId, {
    company: { newName: "Acme" },
    jobTitle,
    status: "INTERVIEW",
  }))!.id;

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
  id = await add("Developer");
  otherId = await add("Designer");
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("setArchived", () => {
  it("moves an application to the archive and back, changing nothing else", async () => {
    const before = await findStored();

    expect(await setArchived(adaId, id, true)).toBe("saved");
    expect(await findStored()).toEqual({
      ...before,
      archivedAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    expect(await listIds("current")).toEqual([otherId]);
    expect(await listIds("archived")).toEqual([id]);

    expect(await setArchived(adaId, id, false)).toBe("saved");
    expect(await findStored()).toEqual({
      ...before,
      updatedAt: expect.any(Date),
    });
    expect(await listIds("current")).toEqual([otherId, id]);
    expect(await listIds("archived")).toEqual([]);
  });

  it("keeps the first time when archived again", async () => {
    await setArchived(adaId, id, true);
    const before = await findStored();

    expect(await setArchived(adaId, id, true)).toBe("saved");
    expect(await findStored()).toEqual(before);
  });
});

it("changes nothing on an archived application until it is restored", async () => {
  const entryId = (await findStored())!.statusHistory[0].id;
  const changes = {
    details: () =>
      updateApplication(adaId, id, {
        company: { newName: "Initech" },
        jobTitle: "Changed",
      }),
    sameStatus: () => changeStatus(adaId, id, { status: "INTERVIEW" }),
    status: () => changeStatus(adaId, id, { status: "OFFER" }),
    pastEvent: () =>
      addPastEvent(adaId, id, {
        previousStatus: null,
        newStatus: "APPLIED",
        changedAt: new Date("2026-01-05"),
      }),
    mistake: () => setMistake(adaId, entryId, true),
  };
  await setArchived(adaId, id, true);
  const before = await findStored();

  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).toBe("archived");
  }
  expect(await findStored()).toEqual(before);
  // The new company was not kept either.
  expect(await listCompanies(adaId)).toHaveLength(2);

  await setArchived(adaId, id, false);
  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).not.toBe("archived");
  }
  expect(await findStored()).toMatchObject({
    jobTitle: "Changed",
    status: "OFFER",
  });
});

it("a change waits for archiving that has started, then saves nothing", async () => {
  let change: Promise<string> | undefined;
  await prisma.$transaction(async (tx) => {
    await tx.application.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
    change = changeStatus(adaId, id, { status: "OFFER" });
    // Long enough for the change to reach the database and wait there.
    await new Promise((resolve) => setTimeout(resolve, 200));
  });

  expect(await change).toBe("archived");
  expect(await findStored()).toMatchObject({ status: "INTERVIEW" });
});

describe("deleteApplication", () => {
  it("deletes it with its history, archived or not, and keeps the rest", async () => {
    const other = await findStored(otherId);

    expect(await deleteApplication(adaId, id)).toBe("deleted");
    expect(await findStored()).toBeNull();
    expect(await prisma.statusHistory.count()).toBe(1);
    expect(await findStored(otherId)).toEqual(other);
    expect(await deleteApplication(adaId, id)).toBe("not-found");

    await setArchived(adaId, otherId, true);
    expect(await deleteApplication(adaId, otherId)).toBe("deleted");
    expect(await prisma.statusHistory.count()).toBe(0);
    expect(await listCompanies(adaId)).toHaveLength(2);
  });
});

it("hides another user's application like one that does not exist", async () => {
  await setArchived(adaId, otherId, true);
  const before = [await findStored(), await findStored(otherId)];

  for (const hidden of [id, otherId, randomUUID(), "wrong"]) {
    expect(await setArchived(graceId, hidden, true)).toBe("not-found");
    expect(await setArchived(graceId, hidden, false)).toBe("not-found");
    expect(await deleteApplication(graceId, hidden)).toBe("not-found");
  }
  expect(await listIds("archived", graceId)).toEqual([]);
  expect([await findStored(), await findStored(otherId)]).toEqual(before);
});
