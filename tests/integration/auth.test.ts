import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/prisma";
import { getLink, getSubjects, waitForEmail } from "../support/mailpit";

// A new address for every test, so each one starts with an empty inbox.
let ada: { name: string; email: string; password: string };

function post(path: string, body: Record<string, unknown>) {
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify(body),
    }),
  );
}

const register = (body: Record<string, unknown> = ada) =>
  post("/sign-up/email", body);

const signIn = (body: Record<string, unknown> = {}) =>
  post("/sign-in/email", {
    email: ada.email,
    password: ada.password,
    ...body,
  });

const confirmAddress = async (text: string) =>
  auth.handler(new Request(getLink(text)));

/** Requests a reset and returns the token from the email. */
async function requestReset(emailCount: number): Promise<string> {
  await post("/request-password-reset", { email: ada.email });
  const link = getLink(await waitForEmail(ada.email, emailCount));
  return new URL(link).searchParams.get("token") ?? "";
}

const getUser = () =>
  prisma.user.findUniqueOrThrow({
    where: { email: ada.email },
    include: { sessions: true, accounts: true },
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
  await prisma.user.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.$disconnect();
});

describe("registering", () => {
  it("creates an unconfirmed user with JAT's defaults, not signed in", async () => {
    const response = await register();
    expect(response.status).toBe(200);

    const user = await getUser();
    expect(user).toMatchObject({
      name: "Ada",
      emailVerified: false,
      preferredView: "TABLE",
      timezone: null,
    });
    expect(user.sessions).toHaveLength(0);
  });

  it("stores a hash instead of the password", async () => {
    await register();

    const [account] = (await getUser()).accounts;
    expect(account.password).toBeTruthy();
    expect(account.password).not.toContain(ada.password);
  });

  it("answers the same way for an email that already has an account", async () => {
    const first = await register();
    await waitForEmail(ada.email);
    const second = await register({
      ...ada,
      email: ada.email.toUpperCase(),
      password: "another password",
    });

    expect(second.status).toBe(first.status);
    expect(second.headers.has("set-cookie")).toBe(false);
    const [firstBody, secondBody] = [await first.json(), await second.json()];
    const changing = {
      id: expect.any(String),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    };
    expect(secondBody).toEqual({
      ...firstBody,
      user: { ...firstBody.user, ...changing },
    });

    // Only the owner of the address learns about the account.
    expect(await waitForEmail(ada.email, 2)).toContain("already has one");
    expect(await prisma.user.count()).toBe(1);
    expect((await signIn({ password: "another password" })).status).toBe(401);
  });

  it("refuses a password shorter than 8 characters", async () => {
    const response = await register({ ...ada, password: "1234567" });

    expect(response.status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
  });

  it("does not let the request mark its own email as verified", async () => {
    await register({ ...ada, emailVerified: true });

    expect((await getUser()).emailVerified).toBe(false);
  });
});

describe("confirming an email address", () => {
  it("allows signing in only after opening the link", async () => {
    await register();
    const email = await waitForEmail(ada.email);
    expect((await signIn()).status).toBe(403);

    const response = await confirmAddress(email);
    expect(response.headers.get("location")).toBe("/email-confirmed");
    expect(response.headers.has("set-cookie")).toBe(false);

    expect((await getUser()).emailVerified).toBe(true);
    expect((await signIn()).status).toBe(200);
  });

  it("sends a new link on sign-in, but only with the right password", async () => {
    await register();
    await waitForEmail(ada.email);

    await signIn({ password: "wrong password" });
    await signIn();
    await waitForEmail(ada.email, 2);

    expect(await getSubjects(ada.email)).toEqual([
      "Confirm your email address for JAT",
      "Confirm your email address for JAT",
    ]);
  });
});

describe("signing in", () => {
  it.each([
    [true, 7 * 24],
    [false, 2],
  ])("sets the session's length (Remember me: %s)", async (rememberMe, hours) => {
    await register();
    await confirmAddress(await waitForEmail(ada.email));
    const before = Date.now();
    await signIn({ rememberMe });

    const [session] = (await getUser()).sessions;
    expect(session.rememberMe).toBe(rememberMe);
    const length = session.expiresAt.getTime() - before;
    expect(length).toBeGreaterThanOrEqual(hours * 3_600_000);
    expect(length).toBeLessThan(hours * 3_600_000 + 60_000);
  });
});

describe("resetting a password", () => {
  const newPassword = "a different password";
  const reset = (token: string, password = newPassword) =>
    post("/reset-password", { token, newPassword: password });

  it("replaces the password and ends every session", async () => {
    await register();
    await confirmAddress(await waitForEmail(ada.email));
    await signIn();
    await signIn();
    expect((await getUser()).sessions).toHaveLength(2);

    expect((await reset(await requestReset(2))).status).toBe(200);

    expect((await getUser()).sessions).toHaveLength(0);
    expect((await signIn()).status).toBe(401);
    expect((await signIn({ password: newPassword })).status).toBe(200);
  });

  it("confirms the address, because the link was sent there", async () => {
    await register();
    await waitForEmail(ada.email);
    await reset(await requestReset(2));

    expect((await getUser()).emailVerified).toBe(true);
  });

  it("ends all links once one is used", async () => {
    await register();
    await waitForEmail(ada.email);
    const older = await requestReset(2);
    const newer = await requestReset(3);

    expect((await reset(newer)).status).toBe(200);
    expect((await reset(newer)).status).toBe(400);
    expect((await reset(older)).status).toBe(400);
  });

  it("refuses an expired link", async () => {
    await register();
    await waitForEmail(ada.email);
    const token = await requestReset(2);
    await prisma.verification.updateMany({ data: { expiresAt: new Date(0) } });

    expect((await reset(token)).status).toBe(400);
  });

  it("does not store the token itself", async () => {
    await register();
    await waitForEmail(ada.email);
    const token = await requestReset(2);

    const [stored] = await prisma.verification.findMany();
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it("answers the same way for an unknown email, without sending one", async () => {
    await register();
    const known = await post("/request-password-reset", { email: ada.email });
    const unknownEmail = `nobody-${randomUUID()}@example.com`;
    const unknown = await post("/request-password-reset", {
      email: unknownEmail,
    });

    expect(unknown.status).toBe(known.status);
    expect(await unknown.json()).toEqual(await known.json());
    await waitForEmail(ada.email, 2);
    expect(await getSubjects(unknownEmail)).toEqual([]);
  });
});
