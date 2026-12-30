import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { groq } from "@/lib/ai/groq";
import {
  createApplication,
  deleteApplication,
  setArchived,
  updateApplication,
} from "@/lib/applications/applications";
import {
  analyzeJob,
  deleteJobAnalysis,
  getJobAnalysis,
} from "@/lib/job-analysis/job-analysis";
import { prisma } from "@/lib/prisma";

// Stands in for the real service, which tests never call.
vi.mock("@/lib/ai/groq", () => ({
  groq: { name: "Groq", isConfigured: vi.fn(), ask: vi.fn() },
}));

const details = {
  company: { newName: "Acme" },
  jobTitle: "Secret title",
  location: "Secret place",
  jobDescription: "Build apps.",
};
const answer = (summary: string | null, requirements = ["React"]) =>
  vi.mocked(groq.ask).mockResolvedValue({ answer: { summary, requirements } });
const findStored = () => prisma.jobAnalysis.findMany();
const findApplication = () =>
  prisma.application.findUniqueOrThrow({ where: { id: applicationId } });

let adaId: string;
let graceId: string;
let applicationId: string;

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  const createUser = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await createUser("ada")).id;
  graceId = (await createUser("grace")).id;
  applicationId = (await createApplication(adaId, {
    ...details,
    status: "SAVED",
  }))!.id;

  vi.mocked(groq.isConfigured).mockReturnValue(true);
  vi.mocked(groq.ask).mockReset();
  answer("First");
});

afterAll(async () => {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("saves a summary without changing the application", async () => {
  const before = await findApplication();

  expect(await analyzeJob(adaId, applicationId)).toEqual({});
  expect(await getJobAnalysis(adaId, applicationId)).toEqual({
    summary: "First",
    requirements: ["React"],
    createdAt: expect.any(Date),
    isOutdated: false,
  });
  expect(await findApplication()).toEqual(before);
});

it("sends the job description and nothing else about the user", async () => {
  await analyzeJob(adaId, applicationId);

  const [prompt] = vi.mocked(groq.ask).mock.calls[0];
  expect(prompt.text).toBe("Build apps.");
  expect(JSON.stringify(prompt)).not.toMatch(/Secret|Acme|ada/);
});

it("replaces the summary when asked again", async () => {
  await analyzeJob(adaId, applicationId);
  const old = new Date("2026-01-01");
  await prisma.jobAnalysis.updateMany({ data: { createdAt: old } });

  answer("Second", []);
  await analyzeJob(adaId, applicationId);
  const [stored, ...others] = await findStored();
  expect(others).toEqual([]);
  expect(stored).toMatchObject({ summary: "Second", requirements: [] });
  expect(stored.createdAt.getTime()).toBeGreaterThan(old.getTime());
});

it("keeps the old summary when a new request fails", async () => {
  await analyzeJob(adaId, applicationId);
  const before = await findStored();

  vi.mocked(groq.ask).mockResolvedValue({ failure: "busy", detail: "Why" });
  expect((await analyzeJob(adaId, applicationId)).error).toMatch(/busy/);
  answer(null, []);
  expect((await analyzeJob(adaId, applicationId)).error).toMatch(/no job/);
  answer("  ");
  expect((await analyzeJob(adaId, applicationId)).error).toMatch(/could not use/);
  expect(await findStored()).toEqual(before);
});

it("asks nothing without a job description", async () => {
  await updateApplication(adaId, applicationId, {
    ...details,
    jobDescription: null,
  });

  expect((await analyzeJob(adaId, applicationId)).error).toMatch(/Add a job/);
  expect(groq.ask).not.toHaveBeenCalled();
});

it("says when the job description has changed since", async () => {
  const change = async (jobDescription: string | null) => {
    await updateApplication(adaId, applicationId, { ...details, jobDescription });
    return (await getJobAnalysis(adaId, applicationId))?.isOutdated;
  };
  await analyzeJob(adaId, applicationId);

  expect(await change("Something else.")).toBe(true);
  expect(await change(null)).toBe(true);
  expect(await change(details.jobDescription)).toBe(false);
});

it("handles changes made while the AI is answering", async () => {
  const during = (work: () => Promise<unknown>) =>
    vi.mocked(groq.ask).mockImplementation(async () => {
      await work();
      return { answer: { summary: "Late", requirements: [] } };
    });

  during(() =>
    updateApplication(adaId, applicationId, {
      ...details,
      jobDescription: "New text.",
    }),
  );
  expect(await analyzeJob(adaId, applicationId)).toEqual({});
  expect(await getJobAnalysis(adaId, applicationId)).toMatchObject({
    isOutdated: true,
  });

  await deleteJobAnalysis(adaId, applicationId);
  during(() => setArchived(adaId, applicationId, true));
  expect((await analyzeJob(adaId, applicationId)).error).toMatch(/archived/);
  await setArchived(adaId, applicationId, false);
  during(() => deleteApplication(adaId, applicationId));
  expect((await analyzeJob(adaId, applicationId)).error).toMatch(/no longer/);
  expect(await findStored()).toEqual([]);
});

it("shows an archived application's summary, but does not change it", async () => {
  await analyzeJob(adaId, applicationId);
  await setArchived(adaId, applicationId, true);
  const before = await findStored();
  vi.mocked(groq.ask).mockClear();

  expect((await analyzeJob(adaId, applicationId)).error).toMatch(/archived/);
  expect(groq.ask).not.toHaveBeenCalled();
  expect(await deleteJobAnalysis(adaId, applicationId)).toBe("archived");
  expect(await findStored()).toEqual(before);
  expect(await getJobAnalysis(adaId, applicationId)).toMatchObject({
    summary: "First",
  });
});

it("deletes a summary on its own or with its application", async () => {
  await analyzeJob(adaId, applicationId);
  expect(await deleteJobAnalysis(adaId, applicationId)).toBe("deleted");
  expect(await deleteJobAnalysis(adaId, applicationId)).toBe("not-found");
  expect(await getJobAnalysis(adaId, applicationId)).toBeNull();
  expect((await findApplication()).jobDescription).toBe("Build apps.");

  await analyzeJob(adaId, applicationId);
  await deleteApplication(adaId, applicationId);
  expect(await findStored()).toEqual([]);
});

it("hides another user's summary like one that does not exist", async () => {
  await analyzeJob(adaId, applicationId);
  const before = await findStored();
  vi.mocked(groq.ask).mockClear();

  for (const hidden of [applicationId, randomUUID(), "wrong"]) {
    expect(await getJobAnalysis(graceId, hidden)).toBeNull();
    expect((await analyzeJob(graceId, hidden)).error).toMatch(/no longer/);
    expect(await deleteJobAnalysis(graceId, hidden)).toBe("not-found");
  }
  expect(groq.ask).not.toHaveBeenCalled();
  expect(await findStored()).toEqual(before);
});
