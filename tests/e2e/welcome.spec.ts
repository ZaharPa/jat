import { expect, test } from "@playwright/test";

test("shows the welcome page", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("JAT");
  await expect(
    page.getByRole("heading", { level: 1, name: "Welcome to JAT" }),
  ).toBeVisible();
});

test("explains what happens to data before registering", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL("/privacy");
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy" }),
  ).toBeVisible();

  await page.goto("/register");
  await expect(
    page.getByRole("link", { name: "What JAT does with your data" }),
  ).toHaveAttribute("href", "/privacy");
});

test("says so when a page does not exist", async ({ page }) => {
  const response = await page.goto("/no-such-page");

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});

test("sends security headers", async ({ request }) => {
  const headers = (await request.get("/sign-in")).headers();

  // Keeps JAT out of other sites' pages.
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  // Keeps password reset links from other sites.
  expect(headers["referrer-policy"]).toBe("same-origin");
  expect(headers["x-powered-by"]).toBeUndefined();
});
