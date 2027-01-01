import { expect } from "@playwright/test";
import { newEmail, password, signIn, test } from "../support/accounts";

// The second server in playwright.config.ts, where emails are off.
test.use({ baseURL: "http://localhost:3101" });

test("registers without confirming the email and signs in again", async ({
  page,
}) => {
  const email = newEmail();
  const register = async () => {
    await page.getByLabel("Name").fill("Ada");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
  };

  await page.goto("/");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByText("JAT cannot send emails yet")).toBeVisible();
  await register();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByText(`Signed in as Ada (${email})`)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await signIn(page, email, password);
  await expect(page).toHaveURL("/dashboard");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  await page.goto("/register");
  await register();
  await expect(
    page.getByText("This email already has an account. Sign in instead."),
  ).toBeVisible();
});

test("does not offer a password reset that cannot work", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("Forgot your password?")).toHaveCount(0);

  const response = await page.goto("/forgot-password");
  expect(response?.status()).toBe(404);
});
