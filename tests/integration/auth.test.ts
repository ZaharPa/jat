import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/prisma";

const ada = {
  name: "Ada",
  email: "ada@example.com",
  password: "correct horse battery",
};

function register(body: Record<string, unknown> = ada) {
  return auth.handler(
    new Request("http://localhost:3000/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(async () => {
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("registering", () => {
  it("creates a user with JAT's defaults and signs them in", async () => {
    const response = await register();
    expect(response.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: ada.email },
      include: { sessions: true },
    });
    expect(user).toMatchObject({
      name: "Ada",
      emailVerified: false,
      preferredView: "TABLE",
      timezone: null,
    });
    expect(user.sessions).toHaveLength(1);
  });

  it("stores a hash instead of the password", async () => {
    await register();

    const [account] = await prisma.account.findMany();
    expect(account.password).toBeTruthy();
    expect(account.password).not.toContain(ada.password);
  });

  it("allows one account per email, ignoring upper and lower case", async () => {
    await register();
    const response = await register({ ...ada, email: "ADA@example.com" });

    expect(response.status).toBe(422);
    expect(await prisma.user.count()).toBe(1);
  });

  it("refuses a password shorter than 8 characters", async () => {
    const response = await register({ ...ada, password: "1234567" });

    expect(response.status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
  });

  it.each([
    [true, 7 * 24],
    [false, 2],
  ])("sets the session's length (Remember me: %s)", async (rememberMe, hours) => {
    const before = Date.now();
    await register({ ...ada, rememberMe });

    const [session] = await prisma.session.findMany();
    expect(session.rememberMe).toBe(rememberMe);
    const length = session.expiresAt.getTime() - before;
    expect(length).toBeGreaterThanOrEqual(hours * 3_600_000);
    expect(length).toBeLessThan(hours * 3_600_000 + 60_000);
  });

  it("does not let the request mark its own email as verified", async () => {
    await register({ ...ada, emailVerified: true });

    expect(await prisma.user.count({ where: { emailVerified: true } })).toBe(0);
  });
});
