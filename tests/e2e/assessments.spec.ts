import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// So short that part of the page is out of sight. The timezone is far enough
// from UTC to show times that were not converted.
test.use({
  viewport: { width: 1300, height: 480 },
  timezoneId: "Asia/Kathmandu",
});

const section = (page: Page) =>
  page.getByRole("region", { name: "Assessments" });
const assessments = (page: Page) => section(page).getByRole("listitem");
const field = (page: Page, name: string) =>
  section(page).getByLabel(name, { exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function setTimezone(page: Page, timezone: string) {
  await page.goto("/settings");
  await page.getByLabel("Timezone").selectOption(timezone);
  await button(page, "Save").click();
  await expect(page.getByText("Timezone saved.")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await button(page, "Save").click();
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(section(page).getByText("No assessments yet.")).toBeVisible();
});

test("adds, edits and deletes assessments, keeping the application's status", async ({
  page,
}) => {
  await button(page, "Add an assessment").click();
  await expect(field(page, "Type")).toBeFocused();
  await expect(field(page, "Type")).toBeInViewport({ ratio: 1 });
  await expect(field(page, "Assessment status")).toHaveValue("PENDING");
  await expect(field(page, "Description (optional)")).toHaveCount(0);
  await field(page, "Type").selectOption("Take-home");
  await button(page, "Save assessment").click();
  await expect(section(page).getByText("Assessment added.")).toBeInViewport();
  await expect(button(page, "Add an assessment")).toBeFocused();
  await expect(assessments(page)).toHaveText([/^Take-homePendingNo deadline/]);

  await button(page, "Add an assessment").click();
  await field(page, "Type").selectOption("Other");
  await field(page, "Description (optional)").fill("Language test");
  // Choosing another type and Other again keeps the description.
  await field(page, "Type").selectOption("Aptitude test");
  await expect(field(page, "Description (optional)")).toHaveCount(0);
  await field(page, "Type").selectOption("Other");
  await field(page, "Deadline (optional)").fill("2026-08-01T09:00");
  await button(page, "Save assessment").click();
  await expect(assessments(page)).toHaveText([
    /^Other: Language test.*Deadline: Aug 1, 2026, 9:00 AM/,
    /^Take-home/,
  ]);

  // Cancelling keeps the old details.
  const takeHome = assessments(page).filter({ hasText: "Take-home" });
  await takeHome.getByRole("button", { name: "Edit assessment" }).click();
  await field(page, "Assessment status").selectOption("Failed");
  await button(page, "Cancel").click();
  await expect(takeHome).toContainText("Pending");
  await expect(
    takeHome.getByRole("button", { name: "Edit assessment" }),
  ).toBeFocused();

  await takeHome.getByRole("button", { name: "Edit assessment" }).click();
  await expect(field(page, "Assessment status")).toHaveValue("PENDING");
  await field(page, "Assessment status").selectOption("Passed");
  await button(page, "Save assessment").click();
  await expect(takeHome).toContainText("Passed");

  // A deadline can be removed.
  const other = assessments(page).filter({ hasText: "Language test" });
  await other.getByRole("button", { name: "Edit assessment" }).click();
  await expect(field(page, "Deadline (optional)")).toHaveValue(
    "2026-08-01T09:00",
  );
  await field(page, "Deadline (optional)").fill("");
  await button(page, "Save assessment").click();
  await expect(other).toContainText("No deadline");

  await takeHome.getByRole("button", { name: "Delete assessment" }).click();
  await expect(page.getByText("Delete this assessment?")).toBeInViewport({
    ratio: 1,
  });
  await expect(button(page, "Delete")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Delete").click();
  await expect(assessments(page)).toHaveText([/^Other: Language test/]);

  await page.reload();
  await expect(assessments(page)).toHaveCount(1);
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("SAVED");
  await expect(
    page.getByRole("region", { name: "Status history" }).getByRole("listitem"),
  ).toHaveCount(1);
});

test("does not save a half-typed deadline as no deadline", async ({ page }) => {
  await button(page, "Add an assessment").click();
  await field(page, "Type").selectOption("Coding test");
  // Fills in the month and leaves the rest empty.
  await field(page, "Deadline (optional)").press("ArrowUp");
  await button(page, "Save assessment").click();
  await expect(field(page, "Deadline (optional)")).toBeFocused();
  await expect(button(page, "Save assessment")).toBeEnabled();
  await page.reload();
  await expect(section(page).getByText("No assessments yet.")).toBeVisible();
});

test("reads and shows deadlines in the browser's timezone, then in the chosen one", async ({
  page,
  context,
}) => {
  const address = page.url();
  const time = assessments(page).locator("time");
  await button(page, "Add an assessment").click();
  await expect(section(page).getByText("Timezone: Asia/Kathmandu")).toBeVisible();
  await field(page, "Type").selectOption("Coding test");
  await field(page, "Deadline (optional)").fill("2026-07-20T10:15");
  await button(page, "Save assessment").click();
  await expect(time).toHaveAttribute("datetime", "2026-07-20T04:30:00.000Z");

  await setTimezone(page, "America/New_York");
  await page.goto(address);
  await expect(time).toHaveText("Jul 20, 2026, 12:30 AM");
  await button(page, "Edit assessment").click();
  await expect(section(page).getByText("Timezone: America/New York")).toBeVisible();
  await expect(field(page, "Deadline (optional)")).toHaveValue(
    "2026-07-20T00:30",
  );

  // The time means what the form said, even if the setting changes meanwhile.
  const other = await context.newPage();
  await setTimezone(other, "Europe/Kyiv");
  await field(page, "Deadline (optional)").fill("2026-07-20T09:00");
  await button(page, "Save assessment").click();
  await expect(time).toHaveAttribute("datetime", "2026-07-20T13:00:00.000Z");
  await expect(time).toHaveText("Jul 20, 2026, 4:00 PM");
});

test("says why an assessment was not saved and keeps what was typed", async ({
  page,
  context,
}) => {
  await button(page, "Add an assessment").click();
  await field(page, "Type").selectOption("Aptitude test");
  await button(page, "Save assessment").click();
  await expect(assessments(page)).toHaveCount(1);

  await setTimezone(page, "Europe/Kyiv");
  await page.goBack();
  await button(page, "Add an assessment").click();
  await field(page, "Type").selectOption("Take-home");
  // Clocks in Kyiv skip this time.
  await field(page, "Deadline (optional)").fill("2026-03-29T03:30");
  await button(page, "Save assessment").click();
  await expect(page.getByText("some times are skipped")).toBeInViewport({
    ratio: 1,
  });
  await expect(field(page, "Deadline (optional)")).toBeFocused();
  await field(page, "Deadline (optional)").fill("2026-03-29T04:30");

  const other = await context.newPage();
  await other.goto(page.url());
  await button(other, "Archive").click();
  // Archived assessments can be read, but not changed.
  await expect(assessments(other)).toHaveText([/^Aptitude test/]);
  for (const name of [
    "Add an assessment",
    "Edit assessment",
    "Delete assessment",
  ]) {
    await expect(button(other, name)).toHaveCount(0);
  }

  await button(page, "Save assessment").click();
  await expect(
    page.getByText("Not saved. This application is archived."),
  ).toBeInViewport({ ratio: 1 });
  await expect(field(page, "Type")).toHaveValue("TAKE_HOME");
  await expect(field(page, "Deadline (optional)")).toHaveValue(
    "2026-03-29T04:30",
  );

  await button(page, "Delete assessment").click();
  await button(page, "Delete").click();
  await expect(
    page.getByText("Not deleted. This application is archived."),
  ).toBeInViewport({ ratio: 1 });

  await button(other, "Restore").click();
  await expect(button(other, "Add an assessment")).toBeVisible();
  await button(page, "Save assessment").click();
  await expect(assessments(page)).toHaveText([/^Take-home/, /^Aptitude test/]);
});
