import { randomInt, randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import { getLink, waitForEmail } from "./mailpit";

// Sign-in attempts are limited per IP address, so each test gets its own.
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({
      "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
    });
  },
});

export const password = "correct horse battery";
export const newEmail = () => `${randomUUID()}@example.com`;

export async function register(page: Page, email: string) {
  await page.goto("/register");
  await page.getByLabel("Name").fill("Ada");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/check-email");
}

export async function signIn(
  page: Page,
  email: string,
  withPassword: string,
  rememberMe = false,
) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(withPassword);
  if (rememberMe) await page.getByLabel("Remember me").check();
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Registers, opens the link in the email and signs in. */
export async function createAccount(page: Page, email: string, rememberMe = false) {
  await register(page, email);
  await page.goto(getLink(await waitForEmail(email)));
  await expect(
    page.getByRole("heading", { name: "Email confirmed" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Sign in" }).click();
  await signIn(page, email, password, rememberMe);
  await expect(page).toHaveURL("/dashboard");
}
