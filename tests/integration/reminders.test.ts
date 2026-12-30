import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createApplication,
  deleteApplication,
  listCurrentApplications,
  setArchived,
} from "@/lib/applications/applications";
import { prisma } from "@/lib/prisma";
import type { ReminderInput } from "@/lib/reminders/reminder-input";
import {
  createReminder,
  deleteReminder,
  listApplicationReminders,
  listReminders,
  setCompleted,
  updateReminder,
} from "@/lib/reminders/reminders";
import { REMINDER_SECTIONS } from "@/lib/reminders/sections";

const input: ReminderInput = {
  text: "Call Anna",
  dueAt: null,
  applicationId: null,
};
const past = new Date("2026-01-01T10:00:00Z");
const future = new Date("2999-01-01T10:00:00Z");

let adaId: string;
let graceId: string;
let applicationId: string;

const findStored = () => prisma.reminder.findMany({ orderBy: { id: "asc" } });
const find = (id: string) => prisma.reminder.findUnique({ where: { id } });
const addApplication = async (userId: string) =>
  (await createApplication(userId, {
    company: { newName: "Acme" },
    jobTitle: "Developer",
    status: "SAVED",
  }))!.id;

/** Adds one of Ada's reminders and returns its ID. */
const seedReminder = async (
  changes: Partial<ReminderInput & { completedAt: Date }> = {},
) =>
  (
    await prisma.reminder.create({
      data: { ...input, ...changes, userId: adaId },
    })
  ).id;

/** The texts in each section that has any. */
const getTexts = (sections: Awaited<ReturnType<typeof listReminders>>) =>
  Object.fromEntries(
    REMINDER_SECTIONS.map((section) => [
      section,
      sections[section].map(({ text }) => text),
    ]).filter(([, texts]) => texts.length > 0),
  );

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

it("lists independent and linked reminders in their sections", async () => {
  await createReminder(adaId, { ...input, text: "Someday" });
  await createReminder(adaId, { text: "Late", dueAt: past, applicationId });
  await createReminder(adaId, { ...input, text: "Soon", dueAt: future });
  await seedReminder({ text: "Done", dueAt: past, completedAt: past });

  const sections = await listReminders(adaId);
  expect(getTexts(sections)).toEqual({
    upcoming: ["Soon"],
    overdue: ["Late"],
    "no-deadline": ["Someday"],
    completed: ["Done"],
  });
  expect(sections.overdue[0]).toMatchObject({
    applicationId,
    application: { jobTitle: "Developer", company: { name: "Acme" } },
  });
  expect(getTexts(await listApplicationReminders(adaId, applicationId))).toEqual(
    { overdue: ["Late"] },
  );
});

it("changes, completes, reopens and deletes only the given reminder", async () => {
  const id = await seedReminder();
  const other = await seedReminder({ text: "Other" });
  const changed = { text: "Call Bob", dueAt: future, applicationId };

  expect(await updateReminder(adaId, id, changed)).toBe("saved");
  expect(await find(id)).toMatchObject(changed);

  expect(await setCompleted(adaId, id, true)).toBe("saved");
  const completed = await find(id);
  expect(completed?.completedAt).toBeInstanceOf(Date);
  // Completing it again keeps the first time.
  expect(await setCompleted(adaId, id, true)).toBe("saved");
  expect(await find(id)).toEqual(completed);
  // So does editing it.
  expect(await updateReminder(adaId, id, input)).toBe("saved");
  expect(await find(id)).toMatchObject({
    ...input,
    completedAt: completed?.completedAt,
  });
  expect(await setCompleted(adaId, id, false)).toBe("saved");
  expect(await find(id)).toMatchObject({ completedAt: null });

  expect(await deleteReminder(adaId, id)).toBe("saved");
  expect(await findStored()).toMatchObject([
    { id: other, text: "Other", completedAt: null },
  ]);
  expect(await deleteReminder(adaId, id)).toBe("not-found");
  expect(await updateReminder(adaId, id, input)).toBe("not-found");
  expect(await setCompleted(adaId, id, true)).toBe("not-found");
});

it("does not let extra input change the owner or complete a reminder", async () => {
  const extra = { ...input, userId: graceId, completedAt: past };
  const id = await seedReminder();

  await createReminder(adaId, extra);
  await updateReminder(adaId, id, extra);
  expect(await findStored()).toMatchObject([
    { userId: adaId, completedAt: null },
    { userId: adaId, completedAt: null },
  ]);
});

it("hides an archived application's reminders from every section until it is restored", async () => {
  await seedReminder({ text: "Own" });
  await seedReminder({ text: "Soon", dueAt: future, applicationId });
  await seedReminder({ text: "Late", dueAt: past, applicationId });
  await seedReminder({ text: "Someday", applicationId });
  await seedReminder({ text: "Done", completedAt: past, applicationId });
  const linked = {
    upcoming: ["Soon"],
    overdue: ["Late"],
    "no-deadline": ["Someday"],
    completed: ["Done"],
  };

  await setArchived(adaId, applicationId, true);
  expect(getTexts(await listReminders(adaId))).toEqual({
    "no-deadline": ["Own"],
  });
  expect(getTexts(await listApplicationReminders(adaId, applicationId))).toEqual(
    linked,
  );

  await setArchived(adaId, applicationId, false);
  expect(getTexts(await listReminders(adaId))).toEqual({
    ...linked,
    "no-deadline": ["Someday", "Own"],
  });
});

it("changes nothing for an archived application, neither in it nor into it", async () => {
  const id = await seedReminder({ applicationId });
  const own = await seedReminder();
  await setArchived(adaId, applicationId, true);
  const before = await findStored();

  expect(await updateReminder(adaId, id, input)).toBe("archived");
  expect(await setCompleted(adaId, id, true)).toBe("archived");
  expect(await deleteReminder(adaId, id)).toBe("archived");
  const linked = { ...input, applicationId };
  expect(await createReminder(adaId, linked)).toBe("application-archived");
  expect(await updateReminder(adaId, own, linked)).toBe("application-archived");
  expect(await findStored()).toEqual(before);
  expect(await listCurrentApplications(adaId)).toEqual([]);

  await setArchived(adaId, applicationId, false);
  expect(await updateReminder(adaId, own, linked)).toBe("saved");
  expect(await deleteReminder(adaId, id)).toBe("saved");
});

it("checks again when a reminder is archived, moved or deleted while a change waits", async () => {
  const id = await seedReminder({ applicationId });
  const archived = await addApplication(adaId);
  await setArchived(adaId, archived, true);
  /** Starts completing the reminder while `work` holds the locks. */
  const completeDuring = async (work: "archive" | "move" | "delete") => {
    let change: Promise<string> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: applicationId },
        data: { archivedAt: work === "archive" ? past : null },
      });
      change = setCompleted(adaId, id, true);
      // Long enough for the change to reach the database and wait there.
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (work === "delete") await tx.reminder.delete({ where: { id } });
      if (work === "move") {
        await tx.reminder.update({
          where: { id },
          data: { applicationId: archived },
        });
      }
    });
    return change;
  };

  expect(await completeDuring("archive")).toBe("archived");
  expect(await completeDuring("move")).toBe("archived");
  expect(await find(id)).toMatchObject({ completedAt: null });
  await prisma.reminder.update({ where: { id }, data: { applicationId } });
  expect(await completeDuring("delete")).toBe("not-found");
});

it("deletes an application's reminders with it, and all of them with the user", async () => {
  await seedReminder({ applicationId });
  await seedReminder({ text: "Own" });

  await deleteApplication(adaId, applicationId);
  expect(await findStored()).toMatchObject([{ text: "Own" }]);
  await prisma.user.delete({ where: { id: adaId } });
  expect(await findStored()).toEqual([]);
});

it("hides another user's reminders and applications like ones that do not exist", async () => {
  const id = await seedReminder({ applicationId });
  const own = (
    await prisma.reminder.create({ data: { ...input, userId: graceId } })
  ).id;
  const before = await findStored();

  expect(getTexts(await listReminders(graceId))).toEqual({
    "no-deadline": ["Call Anna"],
  });
  expect(await listCurrentApplications(graceId)).toEqual([]);
  for (const hidden of [applicationId, randomUUID(), "wrong"]) {
    const linked = { ...input, applicationId: hidden };
    expect(getTexts(await listApplicationReminders(graceId, hidden))).toEqual({});
    expect(await createReminder(graceId, linked)).toBe("no-application");
    expect(await updateReminder(graceId, own, linked)).toBe("no-application");
  }
  for (const hidden of [id, randomUUID(), "wrong"]) {
    expect(await updateReminder(graceId, hidden, input)).toBe("not-found");
    expect(await setCompleted(graceId, hidden, true)).toBe("not-found");
    expect(await deleteReminder(graceId, hidden)).toBe("not-found");
  }
  expect(await findStored()).toEqual(before);

  // The database refuses the link too.
  await expect(
    prisma.reminder.create({
      data: { ...input, applicationId, userId: graceId },
    }),
  ).rejects.toThrow();
});
