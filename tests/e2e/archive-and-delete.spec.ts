import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// So short that part of the page is out of sight.
test.use({ viewport: { width: 1300, height: 480 } });

const rows = (page: Page) => page.getByRole("main").locator("tbody tr");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const banner = (page: Page) =>
  page.getByText("Restore this application to change it.");
const openList = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Lists of applications" })
    .getByRole("link", { name })
    .click();

test.beforeEach(async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await button(page, "Save").click();
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(page.getByRole("heading", { name: "Developer" })).toBeVisible();
});

test("archives an application, shows it in the archive and restores it", async ({
  page,
}) => {
  const address = page.url();
  await button(page, "Archive").click();
  await expect(banner(page)).toBeInViewport({ ratio: 1 });
  // Keyboard users stay where they were.
  await expect(button(page, "Restore")).toBeFocused();

  // It can be read, but not changed.
  await expect(page.getByRole("listitem").filter({ hasText: "Saved" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit", exact: true })).toHaveCount(0);
  for (const name of ["Change status", "Add a past event", "Mark as mistake"]) {
    await expect(button(page, name)).toHaveCount(0);
  }
  await page.goto(`${address}/edit`);
  await expect(page).toHaveURL(address);

  // It still counts for its company.
  await page.goto("/companies");
  await page.getByRole("link", { name: "Acme" }).click();
  await expect(
    page.getByText("because it has 1 application (1 archived)."),
  ).toBeVisible();

  await page.goto("/applications");
  await expect(page.getByText("All your applications are archived.")).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await openList(page, "Archived");
  await expect(rows(page)).toHaveCount(1);

  // Searching stays in the archive.
  await page.getByRole("searchbox").fill("nothing");
  await page.getByRole("searchbox").press("Enter");
  await expect(rows(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Clear search and filters" }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(page).toHaveURL("/applications?show=archived");

  await page.getByRole("link", { name: "Developer" }).click();
  await button(page, "Restore").click();
  await expect(banner(page)).toHaveCount(0);
  await expect(button(page, "Change status")).toBeVisible();
  await page.getByRole("link", { name: "All applications" }).click();
  await expect(rows(page)).toHaveCount(1);
  await openList(page, "Archived");
  await expect(page.getByText("You have no archived applications.")).toBeVisible();
});

test("a page left open cannot change an archived application", async ({
  page,
  context,
}) => {
  const address = page.url();
  const editing = await context.newPage();
  await editing.goto(`${address}/edit`);
  const other = await context.newPage();
  await other.goto(address);
  await button(other, "Archive").click();
  await expect(banner(other)).toBeVisible();

  await page.getByLabel("Status", { exact: true }).selectOption("Applied");
  await button(page, "Change status").click();
  await expect(
    page.getByText("Not saved. This application is archived."),
  ).toBeInViewport({ ratio: 1 });

  await editing.getByLabel("Job title").fill("Changed");
  await button(editing, "Save").click();
  await expect(
    editing.getByRole("alert").filter({ hasText: "This application is archived." }),
  ).toBeInViewport({ ratio: 1 });

  await other.reload();
  await expect(other.getByRole("heading", { name: "Developer" })).toBeVisible();
  await expect(other.getByText("Saved", { exact: true }).first()).toBeVisible();
});

test("deletes an application only after confirming, and keeps its company", async ({
  page,
}) => {
  const address = page.url();
  const question = page.getByRole("alert").filter({ hasText: "Delete “Developer”" });

  await button(page, "Delete application").click();
  await expect(question).toContainText("cannot be undone");
  await expect(question).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Delete")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Keep").click();
  await expect(question).toHaveCount(0);

  await button(page, "Delete application").click();
  await button(page, "Delete").click();
  await expect(page).toHaveURL("/applications");
  await expect(page.getByText("You have no applications yet.")).toBeVisible();
  expect((await page.goto(address))?.status()).toBe(404);

  await page.goto("/companies");
  await page.getByRole("link", { name: "Acme" }).click();
  await expect(button(page, "Delete company")).toBeVisible();
});

test("deletes an archived application and returns to the archive", async ({
  page,
}) => {
  await button(page, "Archive").click();
  await expect(banner(page)).toBeVisible();
  await button(page, "Delete application").click();
  await button(page, "Delete").click();
  await expect(page).toHaveURL("/applications?show=archived");
  await expect(page.getByText("You have no archived applications.")).toBeVisible();
});
