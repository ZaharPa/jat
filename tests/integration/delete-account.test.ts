import { afterAll, beforeEach, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/prisma";
import { createFullWorkspace } from "../support/full-workspace";

const password = "correct horse battery";

/** Every row of every table, as text. */
async function readDatabase() {
  const tables: Record<string, string[]> = {};
  for (const table of Object.keys(Prisma.ModelName)) {
    const rows = await prisma.$queryRawUnsafe<{ row: string }[]>(
      `SELECT to_jsonb(t)::text AS row FROM "${table}" t ORDER BY 1`,
    );
    tables[table] = rows.map(({ row }) => row);
  }
  return tables;
}

/** Fills every table for a user who can sign in and has asked for a reset link. */
async function createUser(name: string) {
  const id = await createFullWorkspace(name);
  const { password: hasher } = await auth.$context;
  await prisma.account.updateMany({
    where: { userId: id },
    data: { accountId: id, password: await hasher.hash(password) },
  });
  await prisma.user.update({ where: { id }, data: { emailVerified: true } });
  await prisma.verification.create({
    data: { identifier: `reset-${name}`, value: id, expiresAt: new Date() },
  });
  return id;
}

function post(path: string, body: Record<string, unknown>, cookie = "") {
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        cookie,
      },
      body: JSON.stringify(body),
    }),
  );
}

/** Signs in and returns the session cookie. */
async function signIn(name: string) {
  const response = await post("/sign-in/email", {
    email: `${name}@example.com`,
    password,
  });
  expect(response.status).toBe(200);
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
}

async function clear() {
  await prisma.aiRequest.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();
}

beforeEach(async () => {
  await clear();
  await createUser("grace");
});

afterAll(async () => {
  await clear();
  await prisma.$disconnect();
});

it("leaves nothing of the user and everything of others", async () => {
  const before = await readDatabase();
  await createUser("ada");
  // Another browser, which the deletion must sign out too.
  await signIn("ada");
  const cookie = await signIn("ada");

  // Fails for a new table until createFullWorkspace fills it.
  const full = await readDatabase();
  for (const table of Object.keys(before)) {
    // Belongs to an IP address, not to a user. Off in these tests.
    if (table === "RateLimit") continue;
    expect(full[table].length, table).toBeGreaterThan(before[table].length);
  }

  expect((await post("/delete-user", { password }, cookie)).status).toBe(200);

  const { AiRequest: requests, ...after } = await readDatabase();
  const { AiRequest: requestsBefore, ...expected } = before;
  expect(after).toEqual(expected);
  // The request still counts in the total for all users, but names nobody.
  const added = requests.filter((row) => !requestsBefore.includes(row));
  expect(added.map((row) => JSON.parse(row))).toEqual([
    { id: expect.any(String), userId: null, createdAt: expect.any(String) },
  ]);
  expect(requests).toHaveLength(requestsBefore.length + 1);
});

it.each([
  ["a wrong password", { password: "wrong password" }],
  ["an empty password", { password: "" }],
  ["no password", {}],
  ["a made-up token", { token: "made-up" }],
])("deletes nothing with %s", async (_, body) => {
  const cookie = await signIn("grace");
  const before = await readDatabase();

  const response = await post("/delete-user", body, cookie);

  expect(response.status).toBe(400);
  expect((await response.json()).code).toBe("INVALID_PASSWORD");
  expect(await readDatabase()).toEqual(before);
});

it("deletes nothing for a signed-out visitor", async () => {
  const before = await readDatabase();
  expect((await post("/delete-user", { password })).status).toBe(401);
  expect(await readDatabase()).toEqual(before);
});
