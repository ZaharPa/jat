import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { groq } from "@/lib/ai/groq";
import {
  createApplication,
  deleteApplication,
  setArchived,
} from "@/lib/applications/applications";
import { createNote } from "@/lib/notes/notes";
import {
  createPracticeSet,
  deletePracticeSet,
  listPracticeSets,
} from "@/lib/practice/practice-sets";
import { prisma } from "@/lib/prisma";

// Stands in for the real service, which tests never call.
vi.mock("@/lib/ai/groq", () => ({
  groq: { name: "Groq", isConfigured: vi.fn(), ask: vi.fn() },
}));

const answer = (name: string) => ({
  answer: {
    questions: Array.from({ length: 8 }, (_, index) => ({
      question: `${name} ${index}?`,
      answerTips: "Tips",
      quote: index === 0 ? "build pages" : "invented words",
    })),
  },
});

let adaId: string;
let graceId: string;
let applicationId: string;

const findStored = () => prisma.practiceSet.findMany({ orderBy: { id: "asc" } });
const list = () => listPracticeSets(adaId, applicationId);
const addApplication = async (userId: string, jobDescription: string | null) =>
  (await createApplication(userId, {
    company: { newName: "Secret company" },
    jobTitle: "Developer",
    jobDescription,
    salaryMin: "4321",
    salaryCurrency: "EUR",
    salaryPeriod: "MONTH",
    status: "SAVED",
  }))!.id;

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
  applicationId = await addApplication(adaId, "You build pages.");

  vi.mocked(groq.isConfigured).mockReturnValue(true);
  vi.mocked(groq.ask).mockReset().mockResolvedValue(answer("First"));
});

afterAll(async () => {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("saves a set for each type and replaces only that type's", async () => {
  expect(await createPracticeSet(adaId, applicationId, "TECHNICAL")).toBe("saved");
  expect(await createPracticeSet(adaId, applicationId, "FINAL")).toBe("saved");
  const [technical, final] = await list();
  expect(technical).toEqual({
    id: expect.any(String),
    type: "TECHNICAL",
    questions: expect.any(Array),
    createdAt: expect.any(Date),
  });
  expect(technical.questions).toHaveLength(8);
  expect(technical.questions.slice(0, 2)).toEqual([
    { question: "First 0?", answerTips: "Tips", quote: "build pages" },
    { question: "First 1?", answerTips: "Tips", quote: null },
  ]);

  vi.mocked(groq.ask).mockResolvedValue(answer("Second"));
  expect(await createPracticeSet(adaId, applicationId, "TECHNICAL")).toBe("saved");
  const [replaced, ...others] = await list();
  expect(replaced.questions[0].question).toBe("Second 0?");
  expect(others).toEqual([final]);
});

it("sends the job and nothing else", async () => {
  await createNote(adaId, applicationId, "Secret note");
  await createPracticeSet(adaId, applicationId, "TECHNICAL");

  const [prompt] = vi.mocked(groq.ask).mock.calls[0];
  expect(prompt.text).toBe(
    "Job title:\nDeveloper\n\nJob description:\nYou build pages.",
  );
  // The job never becomes part of JAT's own instructions.
  expect(prompt.instructions).not.toContain("build pages");
  expect(JSON.stringify(prompt)).not.toMatch(/Secret|4321|ada/);
});

it("asks for nothing without a job text or with an unknown type", async () => {
  const empty = await addApplication(adaId, null);
  expect(await createPracticeSet(adaId, empty, "FINAL")).toBe("no-job-text");
  for (const type of ["OTHER", "constructor", ""]) {
    expect(await createPracticeSet(adaId, applicationId, type)).toBe("no-type");
  }
  expect(groq.ask).not.toHaveBeenCalled();
  expect(await prisma.aiRequest.count()).toBe(0);
});

it("keeps the old questions when new ones cannot be written", async () => {
  await createPracticeSet(adaId, applicationId, "TECHNICAL");
  const before = await findStored();
  const create = () => createPracticeSet(adaId, applicationId, "TECHNICAL");

  vi.mocked(groq.ask).mockResolvedValue({ failure: "busy", detail: "Why" });
  expect(await create()).toEqual({ error: expect.stringMatching(/busy/) });
  vi.mocked(groq.ask).mockResolvedValue({ answer: { questions: [] } });
  expect(await create()).toEqual({ error: expect.stringMatching(/could not use/) });
  vi.mocked(groq.isConfigured).mockReturnValue(false);
  expect(await create()).toEqual({ error: expect.stringMatching(/switched off/) });

  expect(await findStored()).toEqual(before);
  // Still readable while AI is off.
  expect(await list()).toHaveLength(1);
});

it("keeps one set when two requests for a type arrive together", async () => {
  const create = () => createPracticeSet(adaId, applicationId, "TECHNICAL");
  expect(await Promise.all([create(), create()])).toEqual(["saved", "saved"]);
  expect(await findStored()).toHaveLength(1);
});

it("shows an archived application's questions, but changes none", async () => {
  await createPracticeSet(adaId, applicationId, "TECHNICAL");
  const before = await findStored();
  await setArchived(adaId, applicationId, true);
  vi.mocked(groq.ask).mockClear();

  expect(await createPracticeSet(adaId, applicationId, "TECHNICAL")).toBe("archived");
  expect(groq.ask).not.toHaveBeenCalled();
  expect(await deletePracticeSet(adaId, before[0].id)).toBe("archived");
  expect(await findStored()).toEqual(before);
  expect(await list()).toHaveLength(1);
});

it("saves nothing if the application is archived or deleted while AI writes", async () => {
  const create = (meanwhile: () => Promise<unknown>) => {
    vi.mocked(groq.ask).mockImplementation(async () => {
      await meanwhile();
      return answer("Late");
    });
    return createPracticeSet(adaId, applicationId, "TECHNICAL");
  };
  expect(await create(() => setArchived(adaId, applicationId, true))).toBe("archived");
  await setArchived(adaId, applicationId, false);
  expect(await create(() => deleteApplication(adaId, applicationId))).toBe("not-found");
  expect(await findStored()).toEqual([]);
});

it("deletes one set, and all of them with their application", async () => {
  await createPracticeSet(adaId, applicationId, "TECHNICAL");
  await createPracticeSet(adaId, applicationId, "FINAL");
  const [{ id }] = await list();

  expect(await deletePracticeSet(adaId, id)).toBe("deleted");
  expect(await deletePracticeSet(adaId, id)).toBe("not-found");
  expect((await list()).map(({ type }) => type)).toEqual(["FINAL"]);
  await deleteApplication(adaId, applicationId);
  expect(await findStored()).toEqual([]);
});

it("hides another user's questions like ones that do not exist", async () => {
  await createPracticeSet(adaId, applicationId, "TECHNICAL");
  const before = await findStored();
  vi.mocked(groq.ask).mockClear();

  for (const hidden of [applicationId, randomUUID(), "wrong"]) {
    expect(await listPracticeSets(graceId, hidden)).toEqual([]);
    expect(await createPracticeSet(graceId, hidden, "TECHNICAL")).toBe("not-found");
  }
  for (const hidden of [before[0].id, randomUUID(), "wrong"]) {
    expect(await deletePracticeSet(graceId, hidden)).toBe("not-found");
  }
  // Another user's job text is never sent either.
  expect(groq.ask).not.toHaveBeenCalled();
  expect(await findStored()).toEqual(before);
});
