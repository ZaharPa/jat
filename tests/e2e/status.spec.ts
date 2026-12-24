import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// So short that part of the page is out of sight. The timezone is far enough
// from UTC to show times that were not converted.
test.use({
  viewport: { width: 1300, height: 480 },
  timezoneId: "Asia/Kathmandu",
});

const entries = (page: Page) =>
  page.getByRole("region", { name: "Status history" }).getByRole("listitem");
const question = (page: Page) =>
  page.getByRole("alert").filter({ hasText: "When did you apply?" });
const date = (page: Page) => page.getByLabel("Application date");
const appliedOn = (page: Page) =>
  page
    .locator("dl > div")
    .filter({ hasText: "Application date" })
    .getByRole("definition");

async function changeStatus(page: Page, status: string) {
  await page.getByLabel("Status", { exact: true }).selectOption(status);
  await page.getByRole("button", { name: "Change status" }).click();
}

/** Today in the browser's timezone, as date inputs hold it. */
const getToday = (page: Page) =>
  page.evaluate(() => {
    const now = new Date();
    const pad = (part: number) => String(part).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  });

test.beforeEach(async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(entries(page)).toHaveCount(1);
});

test("changes the status from the edit page's link, suggesting today", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page.getByText("Status: Saved.")).toBeInViewport();
  await page.getByRole("link", { name: "Change status" }).click();
  await expect(page.getByLabel("Status", { exact: true })).toBeInViewport();

  await changeStatus(page, "Applied");
  await expect(question(page)).toContainText("left out of the response rate");
  await expect(question(page)).toBeInViewport({ ratio: 1 });
  await expect(date(page)).toHaveValue(await getToday(page));
  await expect(entries(page)).toHaveCount(1);

  await date(page).fill("2026-12-01");
  await page.getByRole("button", { name: "Save with date" }).click();
  await expect(page.getByText("Status changed to Applied.")).toBeVisible();
  await expect(question(page)).toHaveCount(0);
  await expect(appliedOn(page)).toHaveText("Dec 1, 2026");
  await expect(entries(page)).toHaveCount(2);
  await expect(entries(page).first()).toContainText("Applied (from Saved)");

  // The date is known now, so the next change does not ask.
  await changeStatus(page, "Offer");
  await expect(page.getByText("Status changed to Offer.")).toBeVisible();
  await expect(entries(page)).toHaveCount(3);
  await expect(appliedOn(page)).toHaveText("Dec 1, 2026");

  await changeStatus(page, "Offer");
  await expect(page.getByText("The status is already Offer.")).toBeVisible();
  await expect(entries(page)).toHaveCount(3);

  await page.getByRole("link", { name: "All applications" }).click();
  await expect(page).toHaveURL("/applications");
  await expect(page.getByRole("main").getByRole("listitem")).toContainText(
    "Offer",
  );
});

test("suggests no date for later stages and lets the user skip it", async ({
  page,
}) => {
  await changeStatus(page, "Rejected");
  await expect(question(page)).toBeInViewport({ ratio: 1 });
  await expect(date(page)).toHaveValue("");

  // Choosing another status withdraws the question.
  await page.getByLabel("Status", { exact: true }).selectOption("Withdrawn");
  await expect(question(page)).toHaveCount(0);

  await changeStatus(page, "Rejected");
  await page.getByRole("button", { name: "Save without a date" }).click();
  await expect(page.getByText("Status changed to Rejected.")).toBeVisible();
  await expect(appliedOn(page)).toHaveText("Not set");

  await changeStatus(page, "Withdrawn");
  await expect(page.getByText("Status changed to Withdrawn.")).toBeVisible();
  await expect(entries(page)).toHaveCount(3);
});

test("adds a past event in the user's timezone", async ({ page }) => {
  await page.getByRole("button", { name: "Add a past event" }).click();
  await expect(page.getByText("Timezone: Asia/Kathmandu")).toBeVisible();
  await page.getByLabel("Changed to").selectOption("Interview");
  await page.getByLabel("Changed from").selectOption("Interview");
  await page.getByLabel("Date and time").fill("2099-01-01T10:00");
  const add = page.getByRole("button", { name: "Add event" });
  const alert = page.locator("form").getByRole("alert");

  await add.click();
  await expect(alert.filter({ hasText: "different status" })).toBeInViewport();
  await page.getByLabel("Changed from").selectOption("Not known");
  await add.click();
  await expect(alert.filter({ hasText: "has passed" })).toBeInViewport();
  await expect(page.getByLabel("Changed to")).toHaveValue("INTERVIEW");
  await page.getByLabel("Date and time").fill("2026-01-05T10:15");
  await add.click();

  await expect(page.getByText("Past event added.")).toBeVisible();
  await expect(entries(page)).toHaveCount(2);
  await expect(entries(page).last()).toContainText("Interview");
  await expect(entries(page).last()).toContainText("Jan 5, 2026, 10:15 AM");
  await expect(entries(page).last().locator("time").first()).toHaveAttribute(
    "datetime",
    "2026-01-05T04:30:00.000Z",
  );
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("SAVED");
});

test("marks an entry as a mistake after confirming, and removes the mark", async ({
  page,
}) => {
  const entry = entries(page).first();
  const badge = entry.getByText("Mistake", { exact: true });
  const mark = entry.getByRole("button", { name: "Mark as mistake" });

  await mark.click();
  await expect(entry.getByRole("alert").first()).toBeInViewport({ ratio: 1 });
  await expect(entry.getByRole("button", { name: "Cancel" })).toBeFocused();
  await entry.getByRole("button", { name: "Cancel" }).click();
  await expect(badge).toHaveCount(0);

  await mark.click();
  await mark.click();
  await expect(badge).toBeVisible();
  await expect(entry).toContainText("Saved");
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("SAVED");

  await entry.getByRole("button", { name: "Remove mistake mark" }).click();
  await expect(badge).toHaveCount(0);
  await expect(mark).toBeVisible();
});
