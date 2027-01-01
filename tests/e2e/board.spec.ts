import { expect, type Page } from "@playwright/test";
import {
  createAccount,
  newEmail,
  password,
  signIn,
  test,
} from "../support/accounts";
import { seedApplications } from "../support/seed-applications";

// So short that part of the page is out of sight.
test.use({ viewport: { width: 1400, height: 480 } });

const column = (page: Page, status: string) =>
  page.getByRole("region", { name: new RegExp(`^${status} \\d+$`) });
const card = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ hasText: title });
const titles = (page: Page, status: string) =>
  column(page, status).getByRole("link");
const dialog = (page: Page) => page.getByRole("dialog");
const message = (page: Page) => page.getByRole("status");
const view = (page: Page, name: string) =>
  page.getByRole("group", { name: "View" }).getByRole("button", { name });

/**
 * Drops it near the top left of the column, because the rest can be out of sight
 * and an empty column is narrow.
 */
const drag = (page: Page, title: string, status: string) =>
  card(page, title).dragTo(column(page, status), {
    targetPosition: { x: 20, y: 60 },
  });

async function moveByKeyboard(page: Page, title: string, status: string) {
  await card(page, title).getByRole("button", { name: "Change status" }).focus();
  await page.keyboard.press("Enter");
  const select = page.getByLabel("New status");
  await expect(select).toBeFocused();
  await select.selectOption(status);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
}

let email: string;
test.beforeEach(async ({ page }) => {
  email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 3);
  await page.goto("/applications");
  await view(page, "Board").click();
  await expect(view(page, "Board")).toHaveAttribute("aria-pressed", "true");
  await expect(titles(page, "Saved")).toHaveCount(3);
});

test("drags a card, asks for the missing date and puts the card first", async ({
  page,
}) => {
  await drag(page, "Seeded 001", "Applied");
  await expect(dialog(page)).toContainText(
    "Move Seeded 001 at Globex to Applied",
  );
  await expect(dialog(page)).toBeInViewport({ ratio: 1 });
  await expect(dialog(page)).toContainText("left out of the response rate");
  await expect(page.getByLabel("Application date")).not.toHaveValue("");
  await page.getByLabel("Application date").fill("2026-12-01");
  await page.getByRole("button", { name: "Save with date" }).click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(message(page)).toHaveText(
    "Seeded 001 at Globex: Status changed to Applied.",
  );
  await expect(titles(page, "Applied")).toHaveText(["Seeded 001"]);
  await expect(card(page, "Seeded 001")).toContainText("Applied Dec 1, 2026");

  // Now the date is known, so the next move does not ask.
  await drag(page, "Seeded 001", "Offer");
  await expect(titles(page, "Offer")).toHaveText(["Seeded 001"]);
  await expect(message(page)).toContainText("Status changed to Offer.");
  await expect(dialog(page)).toHaveCount(0);

  await drag(page, "Seeded 002", "Offer");
  await expect(page.getByLabel("Application date")).toHaveValue("");
  await page.getByRole("button", { name: "Save without a date" }).click();
  await expect(titles(page, "Offer")).toHaveText(["Seeded 002", "Seeded 001"]);
  await expect(message(page)).toContainText("Seeded 002");

  await page.reload();
  await expect(titles(page, "Offer")).toHaveText(["Seeded 002", "Seeded 001"]);
  await expect(titles(page, "Saved")).toHaveText(["Seeded 003"]);
  await page.getByRole("link", { name: "Seeded 001" }).click();
  await expect(
    page
      .getByRole("region", { name: "Status history" })
      .getByRole("listitem")
      .first(),
  ).toContainText("Offer (from Applied)");
});

test("moves a card with the keyboard only and keeps the focus on it", async ({
  page,
}) => {
  await moveByKeyboard(page, "Seeded 002", "Rejected");
  await expect(dialog(page)).toBeVisible();
  // Cancelling leaves the card where it was.
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(titles(page, "Saved")).toHaveCount(3);
  const button = card(page, "Seeded 002").getByRole("button", {
    name: "Change status",
  });
  await expect(button).toBeFocused();

  await moveByKeyboard(page, "Seeded 002", "Withdrawn");
  await expect(titles(page, "Withdrawn")).toHaveText(["Seeded 002"]);
  await expect(message(page)).toContainText("Status changed to Withdrawn.");
  await expect(button).toBeFocused();
  await expect(button).toBeInViewport({ ratio: 1 });
});

test("puts the card back and says so when saving fails", async ({ page }) => {
  await page.route("**/applications", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  // The first card, because dragging another one would scroll the board.
  const title = await titles(page, "Saved").first().innerText();
  // Zoomed in and scrolled down, the message would be out of sight.
  await page.setViewportSize({ width: 1400, height: 280 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await drag(page, title, "Withdrawn");

  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText(`${title} at Globex: Not saved.`);
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(titles(page, "Saved")).toHaveCount(3);
  await expect(titles(page, "Withdrawn")).toHaveCount(0);

  await page.unroute("**/applications");
  await drag(page, title, "Withdrawn");
  await expect(titles(page, "Withdrawn")).toHaveText([title]);
  await expect(alert).toHaveCount(0);
});

test("explains when the application was archived in another tab", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto("/applications");
  await other.getByRole("link", { name: "Seeded 001" }).click();
  await other.getByRole("button", { name: "Archive" }).click();
  await expect(other.getByRole("button", { name: "Restore" })).toBeVisible();

  await drag(page, "Seeded 001", "Withdrawn");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "This application is archived.",
  );
  await expect(card(page, "Seeded 001")).toHaveCount(0);
});

test("opens in the last view used, on another device too", async ({
  page,
  browser,
}) => {
  // Archived applications and searches stay in the table.
  await page.getByRole("link", { name: "Archived" }).click();
  await expect(page.getByText("no archived applications")).toBeVisible();
  await expect(view(page, "Board")).toHaveCount(0);
  await page.goto("/applications?search=001");
  await expect(page.getByRole("table")).toBeVisible();

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await other.goto("/sign-in");
  await signIn(other, email, password);
  await expect(other).toHaveURL("/dashboard");
  await other.getByRole("link", { name: "Applications", exact: true }).click();
  await expect(titles(other, "Saved")).toHaveCount(3);

  await view(other, "Table").click();
  await expect(other.getByRole("table")).toBeVisible();
  await otherContext.close();
  await page.goto("/applications");
  await expect(page.getByRole("table")).toBeVisible();
  await expect(view(page, "Table")).toHaveAttribute("aria-pressed", "true");
});
