import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// The browser's timezone. It has no daylight saving time.
test.use({ timezoneId: "Asia/Tokyo" });

/** Checks that the time on the settings page is shown in a timezone. */
async function expectTimeIn(page: Page, timeZone: string) {
  const time = page.getByRole("main").locator("time");
  const moment = new Date((await time.getAttribute("datetime")) ?? "");
  const expected = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(moment);
  // Ignores differences between kinds of spaces.
  await expect(time).toHaveText(expected.replace(/\s/g, " "));
}

test("moves between pages with the navigation", async ({ page }) => {
  await createAccount(page, newEmail());
  const nav = page.getByRole("navigation", { name: "Main" });
  const current = nav.locator("[aria-current=page]");
  await expect(current).toHaveText("Workspace");

  await nav.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(current).toHaveText("Settings");

  await nav.getByRole("link", { name: "Workspace" }).click();
  await expect(page).toHaveURL("/workspace");
});

test("shows times in the chosen timezone, or the browser's", async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/settings");

  const select = page.getByLabel("Timezone");
  const save = page.getByRole("button", { name: "Save" });
  const saved = page.locator("form").getByRole("status");
  await expect(select).toHaveValue("");
  await expect(select.locator("option:checked")).toHaveText(
    "Same as my browser (Asia/Tokyo)",
  );
  await expectTimeIn(page, "Asia/Tokyo");

  await select.selectOption("America/New_York");
  await save.click();
  await expect(saved).toHaveText("Timezone saved.");
  await expect(select).toHaveValue("America/New_York");
  await expectTimeIn(page, "America/New_York");

  await page.reload();
  await expect(select).toHaveValue("America/New_York");
  await expectTimeIn(page, "America/New_York");

  await select.selectOption("");
  await save.click();
  await expect(saved).toHaveText("Timezone saved.");
  await expect(select).toHaveValue("");
  await expectTimeIn(page, "Asia/Tokyo");
});
