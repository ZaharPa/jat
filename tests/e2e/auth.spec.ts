import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { Pool } from "pg";
import {
  createAccount,
  newEmail,
  password,
  register,
  signIn,
  test,
} from "../support/accounts";
import { getLink, waitForEmail } from "../support/mailpit";
import { getTestDatabaseUrl } from "../support/test-database";

// Plain SQL, because Playwright cannot load the generated Prisma client.
const db = new Pool({ connectionString: getTestDatabaseUrl() });

test.afterAll(async () => {
  await db.end();
});

// Next.js adds its own empty alert to every page.
const errorMessage = (page: Page) => page.locator("form").getByRole("alert");

test("registers, confirms the email, signs out and signs in again", async ({ page }) => {
  const email = newEmail();

  await createAccount(page, email);
  await expect(page.getByText(`Signed in as Ada (${email})`)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/sign-in");

  await signIn(page, email, password);
  await expect(page).toHaveURL("/dashboard");

  // Signed-in users have no use for the sign-in page.
  await page.goto("/sign-in");
  await expect(page).toHaveURL("/dashboard");
});

test("ends the session itself on sign-out", async ({ page, context }) => {
  await createAccount(page, newEmail());
  const signedInCookies = await context.cookies();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  // Even a copy of the old cookie no longer works.
  await context.addCookies(signedInCookies);
  await page.goto("/dashboard");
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
    await createAccount(page, email, rememberMe);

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
  await page.goto("/sign-in");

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

test("sends signed-out visitors from protected pages to sign-in", async ({
  page,
}) => {
  // Every page there is, so that a new one cannot be forgotten.
  const folder = "src/app/(signed-in)";
  const paths = readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /(^|\/)(page\.tsx|route\.ts)$/.test(file))
    .map((file) => `/${file.replace(/\/[^/]+$/, "").replace("[id]", randomUUID())}`);
  expect(paths.length).toBeGreaterThan(13);

  for (const path of paths) {
    await page.goto(path);
    await expect(page, path).toHaveURL("/sign-in");
  }
});

test("registering does not reveal that an email has an account", async ({
  page,
}) => {
  const email = newEmail();
  await register(page, email);
  // Expects the same page as the first time. Only the email differs.
  await register(page, email);

  expect(await waitForEmail(email, 2)).toContain("already has one");
});

test("asks for a confirmed email before the first sign-in", async ({ page }) => {
  const email = newEmail();
  await register(page, email);

  await page.goto("/sign-in");
  await signIn(page, email, password);
  await expect(errorMessage(page)).toContainText("Confirm your email");

  await page.goto(getLink(await waitForEmail(email, 2)));
  await page.getByRole("link", { name: "Sign in" }).click();
  await signIn(page, email, password);
  await expect(page).toHaveURL("/dashboard");
});

test("explains a confirmation link that does not work", async ({ page }) => {
  await page.goto(
    "/api/auth/verify-email?token=wrong&callbackURL=%2Femail-confirmed",
  );
  await expect(
    page.getByRole("heading", { name: "This link does not work" }),
  ).toBeVisible();
});

test("sets a new password from an emailed link", async ({ page }) => {
  const email = newEmail();
  const newPassword = "a different password";
  await createAccount(page, email);

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.locator("form").getByRole("status")).toContainText(
    `If ${email} has a JAT account`,
  );

  const link = getLink(await waitForEmail(email, 2));
  await page.goto(link);
  await page.getByLabel("New password").fill(newPassword);
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page).toHaveURL("/password-changed");

  // The browser was signed in before, and no longer is.
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/sign-in");
  await signIn(page, email, password);
  await expect(errorMessage(page)).toContainText("incorrect");
  await signIn(page, email, newPassword);
  await expect(page).toHaveURL("/dashboard");

  await page.goto(link);
  await page.getByLabel("New password").fill("yet another password");
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(errorMessage(page)).toContainText("already used");
});

test("gives the same answer to a reset request for an unknown email", async ({
  page,
}) => {
  const email = newEmail();
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.locator("form").getByRole("status")).toContainText(
    `If ${email} has a JAT account`,
  );
});

test("slows down repeated sign-in attempts", async ({
  page,
  extraHTTPHeaders,
}) => {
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

  // Not only in this server's memory: a host can run several servers.
  const { rows } = await db.query(
    `SELECT count FROM "RateLimit" WHERE key LIKE '%/sign-in/email' AND key LIKE $1`,
    [`%${extraHTTPHeaders?.["x-forwarded-for"]}%`],
  );
  expect(rows).toEqual([{ count: 3 }]);
});
