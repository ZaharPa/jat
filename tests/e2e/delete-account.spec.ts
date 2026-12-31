import { expect } from "@playwright/test";
import {
  createAccount,
  newEmail,
  password,
  register,
  signIn,
  test,
} from "../support/accounts";
import { waitForEmail } from "../support/mailpit";
import { seedApplications } from "../support/seed-applications";

test("deletes the account after asking for the password", async ({
  page,
  browser,
  extraHTTPHeaders,
}) => {
  // A short window, in which a message could be out of sight.
  await page.setViewportSize({ width: 1000, height: 480 });
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 3);

  const otherBrowser = await browser.newContext({ extraHTTPHeaders });
  const otherPage = await otherBrowser.newPage();
  await otherPage.goto("/sign-in");
  await signIn(otherPage, email, password);
  await expect(otherPage).toHaveURL("/dashboard");

  await page.goto("/settings");
  await page.getByRole("link", { name: "Delete my account" }).click();
  await expect(page.getByRole("main")).toContainText(email);
  await expect(
    page.getByRole("link", { name: "download your data" }),
  ).toHaveAttribute("href", "/settings/export");

  const submit = page.getByRole("button", { name: "Delete my account" });
  await page.getByLabel("Your password").fill("wrong password");
  await submit.click();
  const error = page.getByText("The password is incorrect.");
  await expect(error).toBeInViewport();
  await page.reload();
  await expect(submit).toBeVisible();

  await page.getByLabel("Your password").fill(password);
  await submit.click();
  await expect(page).toHaveURL("/account-deleted");
  await expect(page.getByRole("heading", { name: "Account deleted" })).toBeVisible();

  // Signed out here and in the other browser.
  await page.goto("/dashboard");
  await expect(page).toHaveURL("/sign-in");
  await otherPage.goto("/applications");
  await expect(otherPage).toHaveURL("/sign-in");
  await otherBrowser.close();

  await signIn(page, email, password);
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "The email or password is incorrect.",
  );

  // The address is free again: this is the email for a new account.
  await register(page, email);
  expect(await waitForEmail(email, 2)).not.toContain("already has one");
});

test("keeps the account when the user changes their mind", async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/settings/delete-account");
  await page.getByRole("link", { name: "Keep my account" }).click();
  await expect(page).toHaveURL("/settings");
});

test("slows down guessing the password", async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/settings/delete-account");

  const field = page.getByLabel("Your password");
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await field.fill(`guess number ${attempt}`);
    await page.getByRole("button", { name: "Delete my account" }).click();
    // The form empties the field once it has an answer.
    await expect(field).toHaveValue("");
    await expect(page.locator("form").getByRole("alert")).toHaveText(
      attempt <= 5 ? "The password is incorrect." : /^Too many attempts/,
    );
  }
});
