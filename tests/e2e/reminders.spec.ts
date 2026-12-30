import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// So short that part of the page is out of sight. The timezone is far enough
// from UTC to show times that were not converted.
test.use({
  viewport: { width: 1300, height: 480 },
  timezoneId: "Asia/Kathmandu",
});

const region = (page: Page, name: string) => page.getByRole("region", { name });
const reminders = (page: Page, section: string) =>
  region(page, section).getByRole("listitem");
const field = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function addReminder(
  page: Page,
  text: string,
  { deadline = "", application = "" } = {},
) {
  await button(page, "Add a reminder").click();
  await field(page, "What to remember").fill(text);
  await field(page, "Deadline (optional)").fill(deadline);
  if (application) {
    await field(page, "Application (optional)").selectOption(application);
  }
  await button(page, "Save reminder").click();
  await expect(page.getByText("Reminder added.")).toBeInViewport();
}

async function addApplication(page: Page) {
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await button(page, "Save").click();
  await expect(page).toHaveURL("/applications");
}

test.beforeEach(async ({ page }) => {
  await createAccount(page, newEmail());
});

test("adds reminders to their sections and moves them between sections", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Reminders" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Upcoming",
    "Overdue",
    "No deadline",
    "Completed",
  ]);

  await addReminder(page, "Update resume");
  await expect(button(page, "Add a reminder")).toBeFocused();
  await addReminder(page, "Call Anna", { deadline: "2999-07-20T10:15" });
  await addReminder(page, "Thank Bob", { deadline: "2026-01-02T09:00" });
  await expect(reminders(page, "Upcoming")).toHaveText([
    /^Call AnnaDeadline: Jul 20, 2999, 10:15 AM/,
  ]);
  await expect(reminders(page, "Overdue")).toHaveText([/^Thank Bob/]);
  await expect(reminders(page, "No deadline")).toHaveText([
    /^Update resumeNo deadline/,
  ]);

  // The reminder goes out of sight, so a message says where it went.
  await reminders(page, "Upcoming")
    .getByRole("button", { name: "Complete" })
    .click();
  await expect(page.getByText("“Call Anna” moved to Completed.")).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole("heading", { name: "Upcoming" })).toBeFocused();
  await expect(reminders(page, "Upcoming")).toHaveCount(0);
  await expect(reminders(page, "Completed")).toHaveText([/^Call Anna.*Completed: /]);

  await reminders(page, "Completed")
    .getByRole("button", { name: "Reopen" })
    .click();
  await expect(page.getByText("“Call Anna” moved to Upcoming.")).toBeInViewport({
    ratio: 1,
  });
  await expect(reminders(page, "Upcoming")).toHaveText([/^Call Anna/]);

  // Removing the deadline moves it too.
  await button(page, "Edit reminder").nth(1).click();
  await expect(field(page, "What to remember")).toHaveValue("Thank Bob");
  await expect(field(page, "Deadline (optional)")).toHaveValue(
    "2026-01-02T09:00",
  );
  await field(page, "Deadline (optional)").fill("");
  await button(page, "Save reminder").click();
  await expect(
    page.getByText("“Thank Bob” moved to No deadline."),
  ).toBeInViewport({ ratio: 1 });
  await expect(reminders(page, "No deadline")).toHaveText([
    /^Thank Bob/,
    /^Update resume/,
  ]);

  const upcoming = reminders(page, "Upcoming");
  await upcoming.getByRole("button", { name: "Delete reminder" }).click();
  await expect(page.getByText("Delete this reminder?")).toBeInViewport({
    ratio: 1,
  });
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Delete").click();
  await expect(upcoming).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(2);
});

test("does not save an empty text or a half-typed deadline", async ({ page }) => {
  await page.goto("/reminders");
  await button(page, "Add a reminder").click();
  await expect(field(page, "What to remember")).toBeFocused();
  await field(page, "What to remember").fill("   ");
  await button(page, "Save reminder").click();
  await expect(page.getByText("Enter what to remember.")).toBeInViewport({
    ratio: 1,
  });

  await field(page, "What to remember").fill("Call Anna");
  // Fills in the month and leaves the rest empty.
  await field(page, "Deadline (optional)").press("ArrowUp");
  await button(page, "Save reminder").click();
  await expect(field(page, "Deadline (optional)")).toBeFocused();
  await expect(button(page, "Save reminder")).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(0);
});

test("keeps an application's reminders on its page, and hides them elsewhere while it is archived", async ({
  page,
  context,
}) => {
  await addApplication(page);
  await page.goto("/reminders");
  await addReminder(page, "Call Anna", {
    deadline: "2026-01-02T09:00",
    application: "Developer at Acme",
  });
  await addReminder(page, "Update resume");
  await reminders(page, "Overdue")
    .getByRole("link", { name: "Developer at Acme" })
    .click();

  const linked = reminders(page, "Reminders");
  await expect(linked).toHaveText([/^Call AnnaOverdue/]);
  await button(page, "Add a reminder").click();
  await expect(field(page, "Application (optional)")).toHaveCount(0);
  await field(page, "What to remember").fill("Send portfolio");
  await button(page, "Save reminder").click();
  await expect(linked).toHaveText([/^Call Anna/, /^Send portfolio/]);

  // Completing moves it below, and the button keeps the focus.
  await linked.first().getByRole("button", { name: "Complete" }).click();
  await expect(linked).toHaveText([/^Send portfolio/, /^Call AnnaCompleted/]);
  await expect(button(page, "Reopen")).toBeFocused();
  await button(page, "Reopen").click();
  await expect(linked).toHaveText([/^Call AnnaOverdue/, /^Send portfolio/]);

  // Editing here keeps the reminder on this application.
  await linked.first().getByRole("button", { name: "Edit reminder" }).click();
  await field(page, "What to remember").fill("Call Anna back");
  await button(page, "Save reminder").click();
  await expect(linked).toHaveText([/^Call Anna back/, /^Send portfolio/]);

  const list = await context.newPage();
  await list.goto("/reminders");
  await expect(list.getByRole("main").getByRole("listitem")).toHaveCount(3);

  await button(page, "Archive").click();
  await expect(linked).toHaveText([/^Call Anna back/, /^Send portfolio/]);
  for (const name of [
    "Add a reminder",
    "Complete",
    "Edit reminder",
    "Delete reminder",
  ]) {
    await expect(button(page, name)).toHaveCount(0);
  }

  // The other tab still shows them, but cannot change them.
  await reminders(list, "Overdue")
    .getByRole("button", { name: "Complete" })
    .click();
  await expect(
    list.getByText("Not saved. This application is archived."),
  ).toBeInViewport({ ratio: 1 });
  await button(list, "Add a reminder").click();
  await field(list, "What to remember").fill("Too late");
  await field(list, "Application (optional)").selectOption("Developer at Acme");
  await button(list, "Save reminder").click();
  await expect(
    list.getByText("Not saved. This application is archived."),
  ).toHaveCount(2);
  await expect(field(list, "Application (optional)")).toBeFocused();
  await expect(field(list, "What to remember")).toHaveValue("Too late");

  await page.getByRole("link", { name: "Reminders" }).click();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveText([
    /^Update resume/,
  ]);
  await page.goBack();
  await button(page, "Restore").click();
  await expect(button(page, "Add a reminder")).toBeVisible();
  await page.getByRole("link", { name: "Reminders" }).click();
  await expect(reminders(page, "Overdue")).toHaveText([/^Call Anna back/]);
});

test("links a reminder to an application later, and unlinks it", async ({
  page,
}) => {
  await addApplication(page);
  await page.goto("/reminders");
  await addReminder(page, "Call Anna");
  const reminder = reminders(page, "No deadline");
  const link = reminder.getByRole("link", { name: "Developer at Acme" });

  for (const [option, count] of [
    ["Developer at Acme", 1],
    ["None", 0],
  ] as const) {
    await button(page, "Edit reminder").click();
    await field(page, "Application (optional)").selectOption(option);
    await button(page, "Save reminder").click();
    await expect(button(page, "Edit reminder")).toBeFocused();
    await expect(link).toHaveCount(count);
  }
});

test("means the time in the timezone the form showed", async ({
  page,
  context,
}) => {
  await page.goto("/reminders");
  await button(page, "Add a reminder").click();
  await expect(page.getByText("Timezone: Asia/Kathmandu")).toBeVisible();
  await field(page, "What to remember").fill("Call Anna");
  await field(page, "Deadline (optional)").fill("2026-07-20T10:15");

  const other = await context.newPage();
  await other.goto("/settings");
  await other.getByLabel("Timezone").selectOption("America/New_York");
  await button(other, "Save").click();
  await expect(other.getByText("Timezone saved.")).toBeVisible();

  await button(page, "Save reminder").click();
  const time = page.getByRole("main").locator("time");
  await expect(time).toHaveAttribute("datetime", "2026-07-20T04:30:00.000Z");
  await expect(time).toHaveText("Jul 20, 2026, 12:30 AM");
});
