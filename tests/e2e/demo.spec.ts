import { expect } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

test("opens a demo that can be changed, and a fresh one each time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByText("This is a demo with sample data.")).toBeVisible();

  await page.goto("/companies/new");
  await page.getByLabel("Name").fill("My own company");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/companies");
  await page.reload();
  await expect(page.getByText("My own company")).toBeVisible();
  await expect(page.getByText("Quill Health")).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL("/dashboard");
  await page.goto("/companies");
  await expect(page.getByText("Quill Health")).toBeVisible();
  await expect(page.getByText("My own company")).toHaveCount(0);
});

test("does not offer loading files or deleting the account in a demo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL("/dashboard");

  await page.goto("/settings/delete-account");
  await expect(page).toHaveURL("/settings");
  await expect(page.getByRole("heading", { name: "Demo" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Load data from a file" })).toHaveCount(0);
});

test("keeps a signed-in user in their own account", async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).click();

  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByText("This is a demo with sample data.")).toHaveCount(0);
});
