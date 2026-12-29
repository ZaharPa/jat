import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createApplication,
  deleteApplication,
  setArchived,
} from "@/lib/applications/applications";
import {
  createNote,
  deleteNote,
  listNotes,
  updateNote,
} from "@/lib/notes/notes";
import { prisma } from "@/lib/prisma";

let adaId: string;
let graceId: string;
let applicationId: string;

const findStored = () => prisma.note.findMany({ orderBy: { id: "asc" } });
const addApplication = async (userId: string) =>
  (await createApplication(userId, {
    company: { newName: "Acme" },
    jobTitle: "Developer",
    status: "SAVED",
  }))!.id;

/** Adds a note with fixed times and returns its ID. */
const seedNote = async (text: string, created = "2026-01-01", changed = created) =>
  (
    await prisma.note.create({
      data: {
        applicationId,
        text,
        createdAt: new Date(created),
        updatedAt: new Date(changed),
      },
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

it("adds a note whose two times are the same until it is edited", async () => {
  expect(await createNote(adaId, applicationId, "<b>Hi</b>\nthere")).toBe("saved");

  const [note, ...others] = await listNotes(adaId, applicationId);
  expect(others).toEqual([]);
  expect(note.text).toBe("<b>Hi</b>\nthere");
  expect(note.updatedAt).toEqual(note.createdAt);
});

it("changes a note's text and change time only", async () => {
  const id = await seedNote("Before");
  await seedNote("Other");
  const createdAt = new Date("2026-01-01");

  expect(await updateNote(adaId, id, "After")).toBe("saved");
  const notes = await listNotes(adaId, applicationId, "changed");
  expect(notes).toEqual([
    { id, text: "After", createdAt, updatedAt: expect.any(Date) },
    { id: expect.any(String), text: "Other", createdAt, updatedAt: createdAt },
  ]);
  expect(notes[0].updatedAt.getTime()).toBeGreaterThan(createdAt.getTime());
});

it("does not count saving the same text as a change", async () => {
  const id = await seedNote("Same");
  const before = await findStored();

  expect(await updateNote(adaId, id, "Same")).toBe("saved");
  expect(await findStored()).toEqual(before);
});

it("sorts by creation time, or by change time if asked to", async () => {
  await seedNote("oldest, changed last", "2026-01-01", "2026-01-09");
  await seedNote("newest", "2026-01-03");
  await seedNote("middle", "2026-01-02", "2026-01-04");
  const list = async (sort?: "added" | "changed") =>
    (await listNotes(adaId, applicationId, sort)).map(({ text }) => text);

  expect(await list()).toEqual(["newest", "middle", "oldest, changed last"]);
  expect(await list("added")).toEqual(await list());
  expect(await list("changed")).toEqual([
    "oldest, changed last",
    "middle",
    "newest",
  ]);
});

it("deletes one note and keeps the others", async () => {
  const id = await seedNote("Delete");
  const kept = await seedNote("Keep");

  expect(await deleteNote(adaId, id)).toBe("deleted");
  expect((await findStored()).map((note) => note.id)).toEqual([kept]);
  expect(await deleteNote(adaId, id)).toBe("not-found");
  expect(await updateNote(adaId, id, "Late")).toBe("not-found");
});

it("shows an archived application's notes, but changes none until it is restored", async () => {
  const id = await seedNote("Keep");
  const changes = {
    create: () => createNote(adaId, applicationId, "New"),
    update: () => updateNote(adaId, id, "Changed"),
    delete: () => deleteNote(adaId, id),
  };
  await setArchived(adaId, applicationId, true);
  const before = await findStored();

  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).toBe("archived");
  }
  expect(await findStored()).toEqual(before);
  expect(await listNotes(adaId, applicationId)).toHaveLength(1);

  await setArchived(adaId, applicationId, false);
  for (const [name, change] of Object.entries(changes)) {
    expect(await change(), name).not.toBe("archived");
  }
  expect(await findStored()).toMatchObject([{ text: "New" }]);
});

it("saves nothing when the note is deleted or archived while the change waits", async () => {
  const id = await seedNote("Before");
  /** Starts an edit while `work` holds the application's lock. */
  const editDuring = async (work: "delete" | "archive") => {
    let edit: Promise<string> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: applicationId },
        data: { archivedAt: work === "archive" ? new Date() : null },
      });
      edit = updateNote(adaId, id, "After");
      // Long enough for the edit to reach the database and wait there.
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (work === "delete") await tx.note.delete({ where: { id } });
    });
    return edit;
  };

  expect(await editDuring("archive")).toBe("archived");
  expect(await findStored()).toMatchObject([{ text: "Before" }]);
  expect(await editDuring("delete")).toBe("not-found");
  expect(await findStored()).toEqual([]);
});

it("deletes notes with their application only", async () => {
  const other = await addApplication(adaId);
  await createNote(adaId, other, "Keep");
  await createNote(adaId, applicationId, "Delete");

  await deleteApplication(adaId, applicationId);
  expect(await findStored()).toMatchObject([{ text: "Keep" }]);
});

it("hides another user's notes like ones that do not exist", async () => {
  const id = await seedNote("Ada's");
  const before = await findStored();

  for (const hidden of [applicationId, randomUUID(), "wrong"]) {
    expect(await listNotes(graceId, hidden)).toEqual([]);
    expect(await createNote(graceId, hidden, "Grace's")).toBe("not-found");
  }
  for (const hidden of [id, randomUUID(), "wrong"]) {
    expect(await updateNote(graceId, hidden, "Grace's")).toBe("not-found");
    expect(await deleteNote(graceId, hidden)).toBe("not-found");
  }
  expect(await findStored()).toEqual(before);
});
