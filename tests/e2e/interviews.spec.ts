import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// So short that part of the page is out of sight. The timezone is far enough
// from UTC to show times that were not converted.
test.use({
  viewport: { width: 1300, height: 480 },
  timezoneId: "Asia/Kathmandu",
});

const section = (page: Page) => page.getByRole("region", { name: "Interviews" });
const interviews = (page: Page) => section(page).getByRole("listitem");
const field = (page: Page, name: string) =>
  section(page).getByLabel(name, { exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const question = (page: Page) => section(page).getByRole("alert");
const status = (page: Page) => page.getByLabel("Status", { exact: true });
const history = (page: Page) =>
  page.getByRole("region", { name: "Status history" }).getByRole("listitem");

async function addInterview(page: Page, outcome = "Pending") {
  await button(page, "Add an interview").click();
  await field(page, "Type").selectOption("Technical");
  await field(page, "Date and time").fill("2026-07-20T10:15");
  await field(page, "Outcome").selectOption(outcome);
  await button(page, "Save interview").click();
  await expect(section(page).getByText("Interview added.")).toBeInViewport();
}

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
  await expect(section(page).getByText("No interviews yet.")).toBeVisible();
});

test("adds, edits and deletes interviews, keeping the status", async ({
  page,
}) => {
  await button(page, "Add an interview").click();
  await expect(field(page, "Type")).toBeFocused();
  await expect(field(page, "Type")).toBeInViewport({ ratio: 1 });
  await expect(field(page, "Outcome")).toHaveValue("PENDING");
  await expect(field(page, "Description (optional)")).toHaveCount(0);
  await field(page, "Type").selectOption("Phone screen");
  await field(page, "Date and time").fill("2026-07-20T10:15");
  await button(page, "Save interview").click();
  await expect(section(page).getByText("Interview added.")).toBeInViewport();
  await button(page, "Keep Saved").click();
  await expect(button(page, "Add an interview")).toBeFocused();
  await expect(interviews(page)).toContainText("Phone screen");
  await expect(interviews(page)).toContainText("Pending");
  await expect(interviews(page)).toContainText("Jul 20, 2026, 10:15 AM");

  await button(page, "Add an interview").click();
  await field(page, "Type").selectOption("Other");
  await field(page, "Description (optional)").fill("System design");
  // Choosing another type and Other again keeps the description.
  await field(page, "Type").selectOption("Final");
  await expect(field(page, "Description (optional)")).toHaveCount(0);
  await field(page, "Type").selectOption("Other");
  await field(page, "Date and time").fill("2026-08-01T09:00");
  await field(page, "Duration in minutes (optional)").fill("90");
  await field(page, "Location (optional)").fill("meet.google.com/abc-defg");
  await button(page, "Save interview").click();
  await expect(interviews(page)).toHaveText([
    /^Other: System design.*1 h 30 min/,
    /^Phone screen/,
  ]);
  await expect(
    interviews(page).getByRole("link", { name: "meet.google.com/abc-defg" }),
  ).toHaveAttribute("href", "https://meet.google.com/abc-defg");

  // Cancelling keeps the old details.
  const phone = interviews(page).filter({ hasText: "Phone screen" });
  await phone.getByRole("button", { name: "Edit interview" }).click();
  await field(page, "Outcome").selectOption("Failed");
  await button(page, "Cancel").click();
  await expect(phone).toContainText("Pending");
  await expect(
    phone.getByRole("button", { name: "Edit interview" }),
  ).toBeFocused();

  await phone.getByRole("button", { name: "Edit interview" }).click();
  await expect(field(page, "Date and time")).toHaveValue("2026-07-20T10:15");
  await expect(field(page, "Outcome")).toHaveValue("PENDING");
  await field(page, "Outcome").selectOption("Passed");
  await field(page, "Location (optional)").fill("12 Main St., Kyiv");
  await button(page, "Save interview").click();
  await expect(phone).toContainText("Passed");
  await expect(phone).toContainText("12 Main St., Kyiv");
  await expect(phone.getByRole("link")).toHaveCount(0);

  await phone.getByRole("button", { name: "Delete interview" }).click();
  await expect(page.getByText("Delete this interview?")).toBeInViewport({
    ratio: 1,
  });
  await expect(button(page, "Delete")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Delete").click();
  await expect(interviews(page)).toHaveText([/^Other: System design/]);

  await page.reload();
  await expect(interviews(page)).toHaveCount(1);
  await expect(status(page)).toHaveValue("SAVED");
  await expect(history(page)).toHaveCount(1);
});

test("offers to change the status, asking for a missing application date", async ({
  page,
}) => {
  await addInterview(page);
  await expect(question(page)).toContainText("status is still Saved");
  await expect(question(page)).toBeInViewport({ ratio: 1 });
  await expect(question(page)).toBeFocused();
  await expect(status(page)).toHaveValue("SAVED");

  await button(page, "Change to Interview").click();
  await expect(question(page)).toContainText("When did you apply?");
  await expect(question(page)).toBeInViewport({ ratio: 1 });
  await expect(status(page)).toHaveValue("SAVED");
  await section(page).getByLabel("Application date").fill("2026-07-01");
  await button(page, "Save with date").click();
  await expect(
    section(page).getByText("Status changed to Interview."),
  ).toBeInViewport();
  await expect(question(page)).toHaveCount(0);
  await expect(button(page, "Add an interview")).toBeFocused();
  await expect(status(page)).toHaveValue("INTERVIEW");
  await expect(history(page)).toHaveCount(2);
  await expect(page.getByText("Jul 1, 2026", { exact: true })).toBeVisible();

  // The status is up to date now, so the next interview does not ask.
  await addInterview(page);
  await expect(interviews(page)).toHaveCount(2);
  await expect(question(page)).toHaveCount(0);
});

test("changes the status only if the user agrees", async ({ page }) => {
  // A cancelled interview is no reason to change it.
  await addInterview(page, "Cancelled");
  await expect(interviews(page)).toHaveCount(1);
  await expect(question(page)).toHaveCount(0);

  // The date can be skipped, and declining changes nothing.
  await status(page).selectOption("Applied");
  await button(page, "Change status").click();
  await button(page, "Save without a date").click();
  await expect(page.getByText("Status changed to Applied.")).toBeVisible();
  await addInterview(page);
  await button(page, "Keep Applied").click();
  await expect(question(page)).toHaveCount(0);
  await expect(status(page)).toHaveValue("APPLIED");
  await expect(history(page)).toHaveCount(2);

  await addInterview(page);
  await button(page, "Change to Interview").click();
  await button(page, "Save without a date").click();
  // The status form shows the new status, not what was chosen there before.
  await expect(status(page)).toHaveValue("INTERVIEW");
  await expect(page.getByText("Status changed to Applied.")).toHaveCount(0);
  await expect(history(page)).toHaveCount(3);
});

test("reads and shows times in the browser's timezone, then in the chosen one", async ({
  page,
  context,
}) => {
  const address = page.url();
  const time = interviews(page).locator("time");
  await button(page, "Add an interview").click();
  await expect(section(page).getByText("Timezone: Asia/Kathmandu")).toBeVisible();
  await field(page, "Type").selectOption("Technical");
  await field(page, "Date and time").fill("2026-07-20T10:15");
  await button(page, "Save interview").click();
  await expect(time).toHaveAttribute("datetime", "2026-07-20T04:30:00.000Z");

  await setTimezone(page, "America/New_York");
  await page.goto(address);
  await expect(time).toHaveText("Jul 20, 2026, 12:30 AM");
  await button(page, "Edit interview").click();
  await expect(section(page).getByText("Timezone: America/New York")).toBeVisible();
  await expect(field(page, "Date and time")).toHaveValue("2026-07-20T00:30");

  // The time means what the form said, even if the setting changes meanwhile.
  const other = await context.newPage();
  await setTimezone(other, "Europe/Kyiv");
  await field(page, "Date and time").fill("2026-07-20T09:00");
  await button(page, "Save interview").click();
  await expect(time).toHaveAttribute("datetime", "2026-07-20T13:00:00.000Z");
  await expect(time).toHaveText("Jul 20, 2026, 4:00 PM");

  // Clocks in Kyiv skip this time.
  await button(page, "Edit interview").click();
  await field(page, "Date and time").fill("2026-03-29T03:30");
  await button(page, "Save interview").click();
  await expect(page.getByText("some times are skipped")).toBeInViewport({
    ratio: 1,
  });
});

test("says why an interview was not saved and keeps what was typed", async ({
  page,
  context,
}) => {
  await button(page, "Add an interview").click();
  await field(page, "Type").selectOption("Behavioral");
  await field(page, "Date and time").fill("2026-07-20T10:15");
  await button(page, "Save interview").click();
  await expect(interviews(page)).toHaveCount(1);

  await button(page, "Add an interview").click();
  await field(page, "Type").selectOption("Final");
  await field(page, "Date and time").fill("2026-07-21T10:15");
  await field(page, "Duration in minutes (optional)").fill("1 hour");
  await button(page, "Save interview").click();
  await expect(page.getByText("Enter whole minutes")).toBeInViewport({ ratio: 1 });
  await expect(field(page, "Duration in minutes (optional)")).toBeFocused();
  await field(page, "Duration in minutes (optional)").fill("60");

  const other = await context.newPage();
  await other.goto(page.url());
  await button(other, "Archive").click();
  // Archived interviews can be read, but not changed.
  await expect(interviews(other)).toHaveText([/^Behavioral/]);
  for (const name of ["Add an interview", "Edit interview", "Delete interview"]) {
    await expect(button(other, name)).toHaveCount(0);
  }

  await button(page, "Save interview").click();
  await expect(
    page.getByText("Not saved. This application is archived."),
  ).toBeInViewport({ ratio: 1 });
  await expect(field(page, "Type")).toHaveValue("FINAL");
  await expect(field(page, "Date and time")).toHaveValue("2026-07-21T10:15");

  await button(page, "Delete interview").click();
  await button(page, "Delete").click();
  await expect(
    page.getByText("Not deleted. This application is archived."),
  ).toBeInViewport({ ratio: 1 });

  await button(other, "Restore").click();
  await expect(button(other, "Add an interview")).toBeVisible();
  await button(page, "Save interview").click();
  await expect(interviews(page)).toHaveText([/^Final.*1 h/, /^Behavioral/]);
});
