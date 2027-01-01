import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { ALL_DEMOS_DAILY_LIMIT, countAiRequest } from "@/lib/ai/usage";
import { auth } from "@/lib/auth/auth";
import { createDemo, MAX_DEMOS } from "@/lib/demo/demo";
import { DEMO_DAILY_LIMIT, isExpiredDemo } from "@/lib/demo/demo-user";
import { getSampleData } from "@/lib/demo/sample-data";
import { readFile } from "@/lib/import/read-file";
import { prisma } from "@/lib/prisma";
import { countOpenedLink } from "@/lib/vacancies/link-limit";

const HOUR_MS = 60 * 60 * 1000;

const startDemo = (cookie = "") =>
  auth.handler(
    new Request("http://localhost:3000/api/auth/start-demo", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        cookie,
      },
      body: "{}",
    }),
  );

const readCookie = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

const addUser = (name: string, demoExpiresAt: Date | null = null) =>
  prisma.user.create({
    data: { name, email: `${name}@example.com`, demoExpiresAt },
  });

async function clear() {
  await prisma.aiRequest.deleteMany();
  await prisma.user.deleteMany();
}

beforeEach(clear);
afterAll(async () => {
  await clear();
  await prisma.$disconnect();
});

it("signs the visitor in to a workspace with sample data", async () => {
  const response = await startDemo();
  expect(response.status).toBe(200);

  const session = await auth.api.getSession({
    headers: new Headers({ cookie: readCookie(response) }),
  });
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session!.user.id },
    include: { accounts: true, applications: true, reminders: true },
  });
  expect(user.accounts).toEqual([]);
  expect(user.applications).toHaveLength(10);
  expect(user.reminders).toHaveLength(5);

  const hoursLeft = (user.demoExpiresAt!.getTime() - Date.now()) / HOUR_MS;
  expect(hoursLeft).toBeCloseTo(24, 1);
  // Otherwise the visitor would be signed out before the demo ends.
  expect(session!.session.expiresAt.getTime()).toBeGreaterThan(
    user.demoExpiresAt!.getTime(),
  );
});

it("gives every demo its own copy", async () => {
  const first = await createDemo();
  const second = await createDemo();

  await prisma.application.deleteMany({ where: { userId: first! } });
  expect(
    await prisma.application.count({ where: { userId: second! } }),
  ).toBe(10);
});

it.each(["2027-01-01T00:00:30Z", "2027-02-28T12:00:00Z", "2028-02-29T23:59:30Z"])(
  "has valid sample data at %s",
  (time) => {
    const now = new Date(time);
    expect(readFile(JSON.stringify(getSampleData(now)), now).error).toBeUndefined();
  },
);

it("deletes expired demos and nobody else when a new one starts", async () => {
  const now = new Date();
  await addUser("expired", now);
  await addUser("running", new Date(now.getTime() + HOUR_MS));
  await addUser("ada");

  await createDemo(now);

  const users = await prisma.user.findMany({ orderBy: { name: "asc" } });
  expect(users.map(({ name }) => name).sort()).toEqual([
    "Demo visitor",
    "ada",
    "running",
  ]);
});

it("knows which demos have expired", () => {
  const now = new Date();
  expect(isExpiredDemo({ demoExpiresAt: now }, now)).toBe(true);
  expect(
    isExpiredDemo({ demoExpiresAt: new Date(now.getTime() + 1) }, now),
  ).toBe(false);
  expect(isExpiredDemo({ demoExpiresAt: null }, now)).toBe(false);
});

it("starts no demo when too many are in use", async () => {
  await prisma.user.createMany({
    data: Array.from({ length: MAX_DEMOS }, (_, index) => ({
      name: "Demo",
      email: `demo-${index}@example.com`,
      demoExpiresAt: new Date(Date.now() + HOUR_MS),
    })),
  });

  const response = await startDemo();
  expect(response.status).toBe(503);
  expect((await response.json()).code).toBe("TOO_MANY_DEMOS");
  expect(await prisma.user.count()).toBe(MAX_DEMOS);
});

it("sends no password reset email for a demo", async () => {
  const id = await createDemo();
  const { email } = await prisma.user.findUniqueOrThrow({ where: { id: id! } });
  const log = vi.spyOn(console, "error");
  const response = await auth.handler(
    new Request("http://localhost:3000/api/auth/request-password-reset", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify({ email }),
    }),
  );
  expect(response.status).toBe(200);
  expect(log).not.toHaveBeenCalled();
});

it("gives demos fewer AI requests and links than other users", async () => {
  const demo = (await createDemo())!;
  const { id: ada } = await addUser("ada");

  for (let i = 0; i < DEMO_DAILY_LIMIT; i++) {
    expect(await countAiRequest(demo)).toBe("counted");
    expect(await countOpenedLink(demo)).toBe("counted");
    expect(await countOpenedLink(ada)).toBe("counted");
  }
  expect(await countAiRequest(demo)).toBe("demo-limit");
  expect(await countOpenedLink(demo)).toBe(DEMO_DAILY_LIMIT);
  expect(await countOpenedLink(ada)).toBe("counted");
});

it("leaves AI requests for other users when demos have used theirs", async () => {
  const { id: busy } = await addUser("busy", new Date(Date.now() + HOUR_MS));
  await prisma.aiRequest.createMany({
    data: Array.from({ length: ALL_DEMOS_DAILY_LIMIT }, () => ({ userId: busy })),
  });
  const demo = (await createDemo())!;
  const { id: ada } = await addUser("ada");

  expect(await countAiRequest(demo)).toBe("total-limit");
  expect(await countAiRequest(ada)).toBe("counted");
});
