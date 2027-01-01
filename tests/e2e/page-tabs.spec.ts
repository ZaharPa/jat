import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { seedApplications } from "../support/seed-applications";

const menu = (page: Page) => page.getByRole("navigation", { name: "Main" });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

/** Something wider than the window would make the whole page scroll sideways. */
const getOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("shows all tabs on a wide screen and marks the open one", async ({
  page,
}) => {
  await createAccount(page, newEmail());
  // The narrowest window that has the tabs.
  await page.setViewportSize({ width: 960, height: 480 });
  await expect(button(page, "Menu")).toBeHidden();
  await expect(menu(page).getByRole("link")).toHaveCount(6);
  expect(await getOverflow(page)).toBeLessThanOrEqual(0);

  await page.goto("/companies/new");
  const marked = menu(page).locator("[aria-current=page]");
  await expect(marked).toHaveText("Companies");
  const settings = menu(page).getByRole("link", { name: "Settings" });
  const top = (await settings.boundingBox())!.y;
  const signOut = (await button(page, "Sign out").boundingBox())!;
  expect(Math.abs(signOut.y - top)).toBeLessThan(20);
});

test("opens the sections from a menu on a phone", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 2);
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(menu(page)).toBeHidden();
  await expect(button(page, "Sign out")).toBeHidden();

  await button(page, "Menu").click();
  await expect(button(page, "Close")).toHaveAttribute("aria-expanded", "true");
  await expect(button(page, "Sign out")).toBeInViewport({ ratio: 1 });
  await menu(page).getByRole("link", { name: "Applications" }).click();
  await expect(page).toHaveURL("/applications");
  await expect(menu(page)).toBeHidden();

  // The folders stand below each other instead of scrolling sideways.
  await button(page, "Board").click();
  const saved = page.getByRole("region", { name: "Saved 2" });
  const applied = page.getByRole("region", { name: "Applied 0" });
  await expect(saved.getByRole("link")).toHaveCount(2);
  const savedBox = (await saved.boundingBox())!;
  expect((await applied.boundingBox())!.y).toBeGreaterThanOrEqual(
    savedBox.y + savedBox.height,
  );
  expect(await getOverflow(page)).toBeLessThanOrEqual(0);
});
