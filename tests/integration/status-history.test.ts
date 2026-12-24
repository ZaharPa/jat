import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApplication } from "@/lib/applications/applications";
import {
  addPastEvent,
  changeStatus,
  listStatusHistory,
  setMistake,
} from "@/lib/applications/status-history";
import { prisma } from "@/lib/prisma";

let adaId: string;
let graceId: string;
let id: string;

const findStored = () =>
  prisma.application.findUniqueOrThrow({
    where: { id },
    include: { statusHistory: { orderBy: { id: "asc" } } },
  });

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
  const created = await createApplication(adaId, {
    company: { newName: "Acme" },
    jobTitle: "Developer",
    status: "SAVED",
  });
  id = created!.id;
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("changeStatus", () => {
  it("saves the status, the date and a history entry", async () => {
    const appliedOn = new Date("2026-12-20");
    const result = await changeStatus(adaId, id, {
      status: "APPLIED",
      appliedOn,
    });

    expect(result).toBe("changed");
    expect(await findStored()).toMatchObject({ status: "APPLIED", appliedOn });
    const history = await listStatusHistory(adaId, id);
    expect(history).toMatchObject([
      { previousStatus: "SAVED", newStatus: "APPLIED", markedMistakeAt: null },
      { previousStatus: null, newStatus: "SAVED" },
    ]);
    expect(history[0].changedAt).toEqual(history[0].recordedAt);
  });

  it("moves in any order", async () => {
    for (const status of ["REJECTED", "SAVED", "OFFER"] as const) {
      expect(await changeStatus(adaId, id, { status })).toBe("changed");
    }
    const history = await listStatusHistory(adaId, id);
    expect(history.map(({ newStatus }) => newStatus)).toEqual([
      "OFFER",
      "SAVED",
      "REJECTED",
      "SAVED",
    ]);
  });

  it("never overwrites or clears an existing date", async () => {
    const first = new Date("2026-12-01");
    await changeStatus(adaId, id, { status: "APPLIED", appliedOn: first });

    const second = new Date("2026-12-20");
    await changeStatus(adaId, id, { status: "OFFER", appliedOn: second });
    expect((await findStored()).appliedOn).toEqual(first);
    await changeStatus(adaId, id, { status: "SAVED", appliedOn: null });
    expect((await findStored()).appliedOn).toEqual(first);
  });

  it("saves nothing when the status is the current one", async () => {
    const before = await findStored();
    const appliedOn = new Date("2026-12-20");

    expect(await changeStatus(adaId, id, { status: "SAVED", appliedOn })).toBe(
      "unchanged",
    );
    expect(await findStored()).toEqual(before);
  });

  it("keeps the history unbroken when changes arrive together", async () => {
    const statuses = ["APPLIED", "SCREENING", "INTERVIEW", "OFFER"] as const;
    await Promise.all(
      statuses.map((status) => changeStatus(adaId, id, { status })),
    );

    const { status, statusHistory } = await findStored();
    expect(statusHistory).toHaveLength(5);
    // Following the entries from the first one leads to the current status.
    const next = new Map(
      statusHistory.map((entry) => [entry.previousStatus, entry.newStatus]),
    );
    let last = next.get(null)!;
    for (let step = 0; step < 4; step++) last = next.get(last)!;
    expect(last).toBe(status);
  });
});

describe("addPastEvent", () => {
  it("adds an entry in its place and keeps the current status", async () => {
    const changedAt = new Date("2026-01-05T10:00:00Z");
    const before = await findStored();
    const event = { previousStatus: null, newStatus: "OFFER", changedAt } as const;

    expect(await addPastEvent(adaId, id, event)).toBe("added");
    expect(await findStored()).toMatchObject({
      status: "SAVED",
      appliedOn: null,
    });
    const history = await listStatusHistory(adaId, id);
    expect(history).toHaveLength(2);
    expect(history[0]).toEqual(before.statusHistory[0]);
    expect(history[1]).toMatchObject(event);
    expect(history[1].recordedAt.getTime()).toBeGreaterThan(
      changedAt.getTime(),
    );
  });
});

it("sorts by event time, then recording time, then ID, newest first", async () => {
  await prisma.statusHistory.deleteMany();
  const early = new Date("2026-01-01");
  const late = new Date("2026-02-01");
  const ids = Array.from({ length: 4 }, () => randomUUID()).sort();
  const add = (index: number, changedAt: Date, recordedAt: Date) =>
    prisma.statusHistory.create({
      data: {
        id: ids[index],
        applicationId: id,
        newStatus: "APPLIED",
        changedAt,
        recordedAt,
      },
    });
  await add(3, early, late);
  await add(0, late, early);
  await add(1, late, late);
  await add(2, late, late);

  const history = await listStatusHistory(adaId, id);
  expect(history.map((entry) => entry.id)).toEqual([
    ids[2],
    ids[1],
    ids[0],
    ids[3],
  ]);
});

describe("setMistake", () => {
  it("marks the first entry and removes the mark, changing nothing else", async () => {
    const before = await findStored();
    const [entry] = before.statusHistory;

    expect(await setMistake(adaId, entry.id, true)).toBe("saved");
    const marked = await findStored();
    expect(marked.statusHistory).toEqual([
      { ...entry, markedMistakeAt: expect.any(Date) },
    ]);
    expect(marked.status).toBe("SAVED");

    expect(await setMistake(adaId, entry.id, false)).toBe("saved");
    expect(await findStored()).toEqual(before);
  });
});

it("hides another user's application and history like missing ones", async () => {
  const before = await findStored();
  const entryId = before.statusHistory[0].id;
  const event = {
    previousStatus: null,
    newStatus: "OFFER",
    changedAt: new Date("2026-01-05"),
  } as const;

  for (const hidden of [id, randomUUID(), "wrong"]) {
    expect(await changeStatus(graceId, hidden, { status: "OFFER" })).toBe(
      "not-found",
    );
    expect(await addPastEvent(graceId, hidden, event)).toBe("not-found");
    expect(await listStatusHistory(graceId, hidden)).toEqual([]);
  }
  for (const hidden of [entryId, randomUUID(), "wrong"]) {
    expect(await setMistake(graceId, hidden, true)).toBe("not-found");
  }
  expect(await findStored()).toEqual(before);
});
