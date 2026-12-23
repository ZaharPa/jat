import { expect, test } from "@playwright/test";

test("shows the welcome page", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("JAT");
  await expect(
    page.getByRole("heading", { level: 1, name: "Welcome to JAT" }),
  ).toBeVisible();
  expect("broken on purpose").toBe("working");
});
