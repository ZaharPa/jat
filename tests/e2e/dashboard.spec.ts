import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { seedApplications } from "../support/seed-applications";

// So short that part of the page is out of sight. The timezone is far enough
// from UTC to show times that were not converted.
const timezoneId = "Asia/Kathmandu";
test.use({ viewport: { width: 1300, height: 480 }, timezoneId });

const region = (page: Page, name: string) => page.getByRole("region", { name });
const upcoming = (page: Page) =>
  region(page, "Upcoming activities").getByRole("listitem");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const openDashboard = (page: Page) =>
  page.getByRole("link", { name: "Dashboard" }).click();

/** A day after today in the browser's timezone, as YYYY-MM-DD. */
const getDay = (daysAhead: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: timezoneId }).format(
    Date.now() + daysAhead * 24 * 60 * 60 * 1000,
  );

test("shows a new user where to start", async ({ page }) => {
  await createAccount(page, newEmail());

  await expect(page.getByText("Nothing in the next 7 days.")).toBeVisible();
  await page.getByRole("link", { name: "Add your first application" }).click();
  await expect(page).toHaveURL("/applications/new");
});

test("shows counts that lead to the applications", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 2);
  await page.goto("/applications/new");
  await page.getByLabel("Company", { exact: true }).selectOption("Globex");
  await page.getByLabel("Job title").fill("Developer");
  await page.getByLabel("Status").selectOption("Withdrawn");
  await button(page, "Save").click();
  await page.getByRole("link", { name: "Seeded 001" }).click();
  await button(page, "Archive").click();
  await expect(button(page, "Restore")).toBeVisible();

  await openDashboard(page);
  const totals = page.getByRole("list", { name: "Totals" });
  await expect(totals.getByRole("listitem")).toHaveText([
    /^Current 2 /,
    /^Ongoing 1 /,
    /^Lifetime 3 /,
  ]);
  const byStatus = page.getByRole("list", { name: "By status" });
  await expect(byStatus.getByRole("listitem")).toHaveText([
    "Saved 1",
    "Applied 0",
    "Screening 0",
    "Interview 0",
    "Offer 0",
    "Rejected 0",
    "Withdrawn 1",
  ]);

  await byStatus.getByRole("link", { name: "Withdrawn 1" }).click();
  await expect(page).toHaveURL("/applications?status=WITHDRAWN");
  await expect(page.getByRole("link", { name: "Developer" })).toBeVisible();
  await expect(page.getByText("1 application found")).toBeVisible();
});

test("lists what is coming up and links to it", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 1);
  await page.goto("/applications");
  await page.getByRole("link", { name: "Seeded 001" }).click();

  const interviews = region(page, "Interviews");
  await button(page, "Add an interview").click();
  await interviews
    .getByLabel("Type", { exact: true })
    .selectOption("Technical");
  await interviews.getByLabel("Date and time").fill(`${getDay(2)}T10:15`);
  await button(page, "Save interview").click();
  await expect(interviews.getByText("Interview added.")).toBeVisible();

  await page.goto("/reminders");
  await button(page, "Add a reminder").click();
  await page.getByLabel("What to remember").fill("Call Anna");
  await page.getByLabel("Deadline (optional)").fill(`${getDay(1)}T09:00`);
  await button(page, "Save reminder").click();
  await expect(page.getByText("Reminder added.")).toBeVisible();

  await openDashboard(page);
  await expect(upcoming(page)).toHaveText([
    /^Call Anna Reminder.*Deadline: .*9:00 AM/,
    /^Technical Interview.*10:15 AM.*Seeded 001 at Globex$/,
  ]);

  // The interview comes first at the top, although the reminder is earlier.
  const nextUp = region(page, "Technical interview at Globex");
  await expect(nextUp).toContainText(/10:15\sAM/);
  await expect(
    nextUp.getByRole("link", { name: "Open application" }),
  ).toHaveAttribute("href", /#interviews$/);

  // The table and the board show it too.
  const day = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(getDay(2)));
  await page.goto("/applications");
  await expect(page.getByRole("row", { name: "Seeded 001" })).toContainText(
    `Technical, ${day}`,
  );
  await button(page, "Board").click();
  await expect(page.getByRole("listitem")).toContainText(`Technical, ${day}`);
  await openDashboard(page);

  await upcoming(page).getByRole("link", { name: "Seeded 001" }).click();
  await expect(
    interviews.getByRole("heading", { name: "Interviews" }),
  ).toBeInViewport();
  await page.goBack();
  await upcoming(page).getByRole("link", { name: "Open reminders" }).click();
  await button(page, "Complete").click();
  await expect(page.getByText("“Call Anna” moved to Completed.")).toBeVisible();

  await openDashboard(page);
  await expect(upcoming(page)).toHaveText([/^Technical/]);
});

test("shows overdue reminders of the last 7 days until they are completed", async ({
  page,
}) => {
  await createAccount(page, newEmail());
  const overdue = region(page, "Overdue reminders");
  await expect(region(page, "Upcoming activities")).toBeVisible();
  await expect(overdue).toHaveCount(0);

  await page.goto("/reminders");
  for (const [text, daysAgo] of [
    ["Send documents", 9],
    ["Call Anna", 2],
  ] as const) {
    await button(page, "Add a reminder").click();
    await page.getByLabel("What to remember").fill(text);
    await page
      .getByLabel("Deadline (optional)")
      .fill(`${getDay(-daysAgo)}T09:00`);
    await button(page, "Save reminder").click();
    await expect(
      page.getByRole("listitem").filter({ hasText: text }),
    ).toBeVisible();
  }

  await openDashboard(page);
  await expect(overdue.getByRole("listitem")).toHaveText([
    /^Call Anna Reminder.*Deadline: .*9:00 AM/,
  ]);
  await overdue.getByRole("link", { name: "Open reminders" }).click();
  await page
    .getByRole("listitem")
    .filter({ hasText: "Call Anna" })
    .getByRole("button", { name: "Complete" })
    .click();
  await expect(page.getByText("“Call Anna” moved to Completed.")).toBeVisible();

  await openDashboard(page);
  await expect(region(page, "Upcoming activities")).toBeVisible();
  await expect(overdue).toHaveCount(0);
});

test("shows statistics for the chosen period", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await expect(region(page, "Upcoming activities")).toBeVisible();
  await expect(region(page, "Statistics")).toHaveCount(0);

  await seedApplications(email, 1);
  await page.reload();
  const statistics = region(page, "Statistics");
  const numbers = statistics
    .getByRole("list", { name: "Statistics" })
    .getByRole("listitem");
  await expect(numbers.last()).toHaveText(/^Response rate No data /);

  for (const [title, status, daysAgo] of [
    ["Sent today", "Applied", 0],
    ["Answered", "Rejected", 20],
    ["Long ago", "Applied", 60],
  ] as const) {
    await page.goto("/applications/new");
    await page.getByLabel("Company", { exact: true }).selectOption("Globex");
    await page.getByLabel("Job title").fill(title);
    await page.getByLabel("Status").selectOption(status);
    await page.getByLabel("Application date").fill(getDay(-daysAgo));
    await button(page, "Save").click();
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  }
  await page.getByRole("link", { name: "Answered" }).click();
  const interviews = region(page, "Interviews");
  await button(page, "Add an interview").click();
  await interviews
    .getByLabel("Type", { exact: true })
    .selectOption("Technical");
  await interviews.getByLabel("Date and time").fill(`${getDay(-10)}T10:15`);
  await button(page, "Save interview").click();
  await expect(interviews.getByText("Interview added.")).toBeVisible();

  await openDashboard(page);
  const period = page.getByRole("navigation", { name: "Period" });
  const chosen = period.locator("[aria-current]");
  await expect(chosen).toHaveText("30 days");
  await expect(numbers).toHaveText([
    /^Submitted applications 2 /,
    /^Interviews held 1 /,
    /^Response rate 50% 1 of 2 /,
  ]);

  await period.getByRole("link", { name: "7 days" }).click();
  await expect(chosen).toHaveText("7 days");
  await expect(numbers).toHaveText([
    /^Submitted applications 1 /,
    /^Interviews held 0 /,
    /^Response rate 0% 0 of 1 /,
  ]);
  // The page did not jump to the top.
  await expect(period).toBeInViewport();

  await period.getByRole("link", { name: "All time" }).click();
  await expect(page).toHaveURL("/dashboard?period=all");
  await page.reload();
  await expect(chosen).toHaveText("All time");
  await expect(numbers).toHaveText([
    /^Submitted applications 3 /,
    /^Interviews held 1 /,
    /^Response rate 33% 1 of 3 /,
  ]);
});
