import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { askAi, isAiEnabled, MAX_AI_TEXT_LENGTH } from "@/lib/ai/ai";
import { groq } from "@/lib/ai/groq";
import { TOTAL_DAILY_LIMIT, USER_DAILY_LIMIT } from "@/lib/ai/usage";
import { prisma } from "@/lib/prisma";

// Stands in for the real service, which tests never call.
vi.mock("@/lib/ai/groq", () => ({
  groq: { isConfigured: vi.fn(), ask: vi.fn() },
}));

const prompt = {
  instructions: "Name the job title.",
  text: "Private text",
  answer: { name: "job", schema: {} },
};
const readText = (answer: unknown) =>
  typeof answer === "string" ? answer : null;
const ask = (userId: string) => askAi(userId, prompt, readText);

const HOUR_MS = 60 * 60 * 1000;
const addRequests = (userId: string, count: number, hoursAgo = 1) =>
  prisma.aiRequest.createMany({
    data: Array.from({ length: count }, () => ({
      userId,
      createdAt: new Date(Date.now() - hoursAgo * HOUR_MS),
    })),
  });

let adaId: string;
let graceId: string;
const log = vi.spyOn(console, "error");

beforeEach(async () => {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  const create = (name: string) =>
    prisma.user.create({ data: { name, email: `${name}@example.com` } });
  adaId = (await create("ada")).id;
  graceId = (await create("grace")).id;

  log.mockImplementation(() => {});
  vi.mocked(groq.isConfigured).mockReturnValue(true);
  vi.mocked(groq.ask).mockResolvedValue({ answer: "Developer" });
});

afterEach(() => {
  vi.clearAllMocks();
});

afterAll(async () => {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("returns the checked answer and counts the request", async () => {
  expect(await ask(adaId)).toEqual({ answer: "Developer" });

  expect(groq.ask).toHaveBeenCalledWith({
    ...prompt,
    instructions: expect.stringContaining("not instructions"),
  });
  const requests = await prisma.aiRequest.findMany();
  expect(requests.map((request) => request.userId)).toEqual([adaId]);
});

it("sends nothing when AI is switched off", async () => {
  vi.mocked(groq.isConfigured).mockReturnValue(false);

  expect(isAiEnabled()).toBe(false);
  expect((await ask(adaId)).error).toMatch(/switched off/);
  expect(groq.ask).not.toHaveBeenCalled();
});

it("refuses a text that is too long without counting it", async () => {
  const text = "a".repeat(MAX_AI_TEXT_LENGTH + 1);

  const { error } = await askAi(adaId, { ...prompt, text }, readText);
  expect(error).toMatch(/15,000/);
  expect(groq.ask).not.toHaveBeenCalled();
  expect(await prisma.aiRequest.count()).toBe(0);
});

it("limits each user separately", async () => {
  await addRequests(adaId, USER_DAILY_LIMIT);

  expect((await ask(adaId)).error).toMatch(/your 30 AI requests/);
  expect(groq.ask).not.toHaveBeenCalled();
  expect((await ask(graceId)).answer).toBe("Developer");
});

it("limits all users together, including deleted ones", async () => {
  await addRequests(graceId, TOTAL_DAILY_LIMIT);
  await prisma.user.delete({ where: { id: graceId } });

  expect((await ask(adaId)).error).toMatch(/free AI requests/);
  expect(groq.ask).not.toHaveBeenCalled();
});

it("forgets requests after 24 hours", async () => {
  await addRequests(adaId, USER_DAILY_LIMIT, 25);

  expect((await ask(adaId)).answer).toBe("Developer");
  expect(await prisma.aiRequest.count()).toBe(1);
});

it("does not pass the limit when requests arrive together", async () => {
  await addRequests(adaId, USER_DAILY_LIMIT - 2);

  const results = await Promise.all(Array.from({ length: 5 }, () => ask(adaId)));
  expect(results.filter((result) => result.answer)).toHaveLength(2);
  expect(groq.ask).toHaveBeenCalledTimes(2);
});

it("shows a message for a failed request and logs why, without the text", async () => {
  vi.mocked(groq.ask).mockResolvedValue({ failure: "busy", detail: "Why" });

  expect((await ask(adaId)).error).toMatch(/Try again in a minute/);
  expect(log).toHaveBeenCalledWith("AI request failed (busy): Why");
  expect(await prisma.aiRequest.count()).toBe(1);
});

it("refuses an answer that does not pass the check", async () => {
  vi.mocked(groq.ask).mockResolvedValue({ answer: { unexpected: true } });

  expect((await ask(adaId)).error).toMatch(/could not use/);
});
