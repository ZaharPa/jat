import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { getSubjects } from "../support/mailpit";

let handler: (request: Request) => Promise<Response>;
let ada: { name: string; email: string; password: string };

const post = (path: string, body: Record<string, unknown>) =>
  handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify(body),
    }),
  );

beforeAll(async () => {
  // As on the live copy, which has no mail server.
  vi.stubEnv("ACCOUNT_EMAILS", "off");
  vi.stubEnv("SMTP_URL", undefined);
  vi.stubEnv("EMAIL_FROM", undefined);
  // The settings are read when the module loads.
  handler = (await import("@/lib/auth/auth")).auth.handler;
});

beforeEach(async () => {
  ada = {
    name: "Ada",
    email: `ada-${randomUUID()}@example.com`,
    password: "correct horse battery",
  };
  await prisma.user.deleteMany();
  await prisma.verification.deleteMany();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

it("signs a new user in at once, without an email", async () => {
  const response = await post("/sign-up/email", ada);
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toContain("session_token=");

  const user = await prisma.user.findUniqueOrThrow({
    where: { email: ada.email },
    include: { sessions: true },
  });
  expect(user.sessions).toHaveLength(1);
  // So that the address still has to be confirmed once emails are on.
  expect(user.emailVerified).toBe(false);
  expect(await getSubjects(ada.email)).toEqual([]);
});

it("lets the user sign in again, only with the right password", async () => {
  await post("/sign-up/email", ada);

  const { email, password } = ada;
  expect((await post("/sign-in/email", { email, password })).status).toBe(200);
  expect(
    (await post("/sign-in/email", { email, password: "wrong password" })).status,
  ).toBe(401);
});

it("refuses an email that has an account, and signs nobody in", async () => {
  await post("/sign-up/email", ada);

  const response = await post("/sign-up/email", {
    ...ada,
    email: ada.email.toUpperCase(),
    password: "another password",
  });
  expect(response.status).toBe(422);
  expect(response.headers.get("set-cookie")).toBeNull();
  expect((await response.json()).code).toBe(
    "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
  );
  expect(await prisma.session.count()).toBe(1);
});

it("does not create a reset link that nobody would receive", async () => {
  await post("/sign-up/email", ada);

  const response = await post("/request-password-reset", { email: ada.email });
  expect(response.status).toBe(400);
  expect(await prisma.verification.count()).toBe(0);
});
