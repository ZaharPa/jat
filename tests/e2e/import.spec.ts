import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { seedApplications } from "../support/seed-applications";

const load = async (page: Page, name: string, content: Buffer) => {
  await page
    .getByLabel("JAT data file")
    .setInputFiles({ name, mimeType: "application/json", buffer: content });
  await page.getByRole("button", { name: "Load data" }).click();
};

test("loads a downloaded file into another account", async ({ page, browser, extraHTTPHeaders }) => {
  const email = newEmail();
  await createAccount(page, email);
  // Not seeded, because those have no history.
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Globex");
  await page.getByLabel("Job title").fill("Data analyst");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL("/applications");

  await page.goto("/settings");
  const started = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download my data" }).click();
  const content = await readFile(await (await started).path());

  const context = await browser.newContext({ extraHTTPHeaders });
  const other = await context.newPage();
  // A short window, in which a message could be out of sight.
  await other.setViewportSize({ width: 1000, height: 480 });
  await createAccount(other, newEmail());
  await other.goto("/settings");
  await load(other, "jat-data.json", content);
  const message = other.getByText("Added 1 application and 1 company.");
  await expect(message).toBeInViewport();

  await load(other, "jat-data.json", content);
  await expect(other.getByText(/^Nothing was added, because you already/)).toBeInViewport();

  await other.getByRole("link", { name: "Applications" }).click();
  await expect(other.getByRole("link", { name: "Data analyst" })).toHaveCount(1);
  await context.close();
});

test("explains why a file cannot be loaded", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 480 });
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 1);
  await page.goto("/settings");

  await load(page, "notes.txt", Buffer.from("Hello"));
  await expect(page.getByText(/This is not a JAT data file/)).toBeInViewport();

  // Refused in the browser: the server would only show a general error.
  await load(page, "big.json", Buffer.alloc(4_000_001, " "));
  await expect(page.getByText(/This file is too large/)).toBeInViewport();

  // The largest allowed file reaches the server.
  await load(page, "full.json", Buffer.alloc(4_000_000, " "));
  await expect(page.getByText(/This is not a JAT data file/)).toBeInViewport();

  await page.goto("/applications");
  await expect(page.getByRole("link", { name: /^Seeded/ })).toHaveCount(1);
});
