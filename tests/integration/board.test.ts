import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createApplication,
  listBoardApplications,
  setArchived,
} from "@/lib/applications/applications";
import { addPastEvent, changeStatus } from "@/lib/applications/status-history";
import { prisma } from "@/lib/prisma";

let adaId: string;
let graceId: string;

const add = async (jobTitle: string) =>
  (await createApplication(adaId, {
    company: { newName: "Acme" },
    jobTitle,
    status: "SAVED",
  }))!.id;
const listTitles = async (userId: string) =>
  (await listBoardApplications(userId)).map(({ jobTitle }) => jobTitle);

beforeEach(async () => {
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("lists the latest status change first, not counting past events", async () => {
  const first = await add("First");
  const second = await add("Second");
  await add("Third");
  expect(await listTitles(adaId)).toEqual(["Third", "Second", "First"]);

  await changeStatus(adaId, first, { status: "OFFER" });
  expect(await listTitles(adaId)).toEqual(["First", "Third", "Second"]);

  await addPastEvent(adaId, second, {
    previousStatus: null,
    newStatus: "APPLIED",
    changedAt: new Date("2026-01-05T10:00:00Z"),
  });
  expect(await listTitles(adaId)).toEqual(["First", "Third", "Second"]);
});

it("leaves out archived and other users' applications", async () => {
  await add("Current");
  await setArchived(adaId, await add("Archived"), true);

  expect(await listTitles(adaId)).toEqual(["Current"]);
  expect(await listTitles(graceId)).toEqual([]);
});
