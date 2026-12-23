import { randomInt, randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import { Pool } from "pg";
import { getTestDatabaseUrl } from "../support/test-database";

// Sign-in attempts are limited per IP address, so each test gets its own.
const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({
      "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
    });
  },
});

// Plain SQL, because Playwright cannot load the generated Prisma client.
const db = new Pool({ connectionString: getTestDatabaseUrl() });

test.afterAll(async () => {
  await db.end();
});

const password = "correct horse battery";
const newEmail = () => `${randomUUID()}@example.com`;

// Next.js adds its own empty alert to every page.
const errorMessage = (page: Page) => page.locator("form").getByRole("alert");

async function register(page: Page, email: string, rememberMe = false) {
  await page.goto("/register");
  await page.getByLabel("Name").fill("Ada");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  if (rememberMe) await page.getByLabel("Remember me").check();
  await page.getByRole("button", { name: "Create account" }).click();
}

async function signIn(page: Page, email: string, withPassword: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(withPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("registers, signs out and signs in again", async ({ page }) => {
  const email = newEmail();

  await register(page, email);
  await expect(page).toHaveURL("/workspace");
  await expect(page.getByText(`Signed in as Ada (${email})`)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/workspace");
  await expect(page).toHaveURL("/sign-in");

  await signIn(page, email, password);
  await expect(page).toHaveURL("/workspace");

  // Signed-in users have no use for the sign-in page.
  await page.goto("/sign-in");
  await expect(page).toHaveURL("/workspace");
});

test("ends the session itself on sign-out", async ({ page, context }) => {
  await register(page, newEmail());
  await expect(page).toHaveURL("/workspace");
  const signedInCookies = await context.cookies();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  // Even a copy of the old cookie no longer works.
  await context.addCookies(signedInCookies);
  await page.goto("/workspace");
  await expect(page).toHaveURL("/sign-in");
});

/** Moves the end of the user's session to `minutes` from now. */
async function setMinutesLeft(email: string, minutes: number) {
  const { rowCount } = await db.query(
    `UPDATE "Session" SET "expiresAt" = now() + $2 * interval '1 minute'
     WHERE "userId" = (SELECT id FROM "User" WHERE email = $1)`,
    [email, minutes],
  );
  expect(rowCount).toBe(1);
}

async function getMinutesLeft(email: string): Promise<number> {
  const { rows } = await db.query(
    `SELECT extract(epoch FROM "expiresAt" - now())::float / 60 AS minutes
     FROM "Session"
     WHERE "userId" = (SELECT id FROM "User" WHERE email = $1)`,
    [email],
  );
  return rows[0].minutes;
}

for (const { rememberMe, minutes } of [
  { rememberMe: true, minutes: 7 * 24 * 60 },
  { rememberMe: false, minutes: 2 * 60 },
]) {
  test(`extends a session on use, Remember me ${rememberMe ? "on" : "off"}`, async ({
    page,
    context,
  }) => {
    const email = newEmail();
    await register(page, email, rememberMe);
    await expect(page).toHaveURL("/workspace");

    // Extending changes only the database, so the cookie must last far longer.
    const cookies = await context.cookies();
    const cookie = cookies.find(({ name }) => name.endsWith("session_token"));
    expect(cookie?.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 86_400);

    await setMinutesLeft(email, 10);
    await page.reload();
    await expect(page.getByText("Signed in as Ada")).toBeVisible();
    const left = await getMinutesLeft(email);
    expect(left).toBeGreaterThan(minutes - 2);
    expect(left).toBeLessThanOrEqual(minutes);

    await setMinutesLeft(email, -1);
    await page.reload();
    await expect(page).toHaveURL("/sign-in");
  });
}

test("gives the same message for a wrong password and an unknown email", async ({
  page,
}) => {
  const email = newEmail();
  await register(page, email);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  const message = "The email or password is incorrect.";
  await page.getByLabel("Remember me").check();
  await signIn(page, email, "wrong password");
  await expect(errorMessage(page)).toHaveText(message);
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await expect(page.getByLabel("Remember me")).toBeChecked();

  await page.reload();
  await signIn(page, newEmail(), password);
  await expect(errorMessage(page)).toHaveText(message);
});

test("sends signed-out visitors from the workspace to sign-in", async ({
  page,
}) => {
  await page.goto("/workspace");
  await expect(page).toHaveURL("/sign-in");
});

test("refuses a second account with the same email", async ({ page }) => {
  const email = newEmail();
  await register(page, email);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  await register(page, email);
  await expect(errorMessage(page)).toContainText("already exists");
});

test("slows down repeated sign-in attempts", async ({ page }) => {
  await page.goto("/sign-in");

  for (let attempt = 0; attempt < 3; attempt++) {
    const response = page.waitForResponse(
      (r) => r.request().method() === "POST",
    );
    await signIn(page, "nobody@example.com", "wrong password");
    await response;
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  }
  await signIn(page, "nobody@example.com", "wrong password");

  await expect(errorMessage(page)).toContainText("Too many attempts");
});
