import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { seedApplications } from "../support/seed-applications";

test("downloads the user's data as a JSON file", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 30);

  await page.goto("/settings");
  const started = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download my data" }).click();
  const download = await started;
  expect(download.suggestedFilename()).toMatch(/^jat-data-\d{4}-\d\d-\d\d\.json$/);

  const file = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(file.profile).toMatchObject({ name: "Ada", email });
  expect(file.companies).toMatchObject([{ name: "Globex" }]);
  // More than one page of the list.
  expect(file.applications).toHaveLength(30);
  // The page stays as it was.
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  const response = await page.request.get("/settings/export");
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("sends a signed-out visitor to the sign-in page", async ({ page, context }) => {
  await createAccount(page, newEmail());
  await page.goto("/settings");
  await context.clearCookies();
  await page.getByRole("link", { name: "Download my data" }).click();
  await expect(page).toHaveURL("/sign-in");
});
