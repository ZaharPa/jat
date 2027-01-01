import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { seedApplications } from "../support/seed-applications";

const tab = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

/** Notes every animation from now on, because most are over within a second. */
const watchAnimations = (page: Page) =>
  page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      for (const animation of document.getAnimations()) {
        if (animation instanceof CSSAnimation) {
          const { pseudoElement } = animation.effect as KeyframeEffect;
          seen.add(`${animation.animationName} ${pseudoElement ?? ""}`.trim());
        }
      }
      if (document.querySelector("[data-confetti]")) seen.add("confetti");
      requestAnimationFrame(look);
    };
    look();
  });
const getSeen = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);

async function changeStatusToOffer(page: Page) {
  await page.getByLabel("Status", { exact: true }).selectOption("Offer");
  await button(page, "Change status").click();
  await button(page, "Save without a date").click();
  await expect(page.getByText("Status changed to Offer.")).toBeVisible();
}

test("keeps the page in place when switching tabs", async ({ page }) => {
  await createAccount(page, newEmail());
  await tab(page, "Contacts").click();
  await expect(page).toHaveURL("/contacts");
  await page.waitForFunction(() => document.getAnimations().length === 0);

  await page.evaluate(() => {
    const places = new Set<string>();
    Object.assign(window, { places });
    const look = () => {
      const panel = document.querySelector("main")!.getBoundingClientRect();
      const title = document.querySelector("main h1")!.getBoundingClientRect();
      places.add([panel.top, panel.width, title.top].map(Math.round).join());
      requestAnimationFrame(look);
    };
    look();
  });
  await tab(page, "Companies").click();
  await expect(page.getByRole("heading", { name: "Companies" })).toBeVisible();
  await page.waitForFunction(() => document.getAnimations().length === 0);
  const places = await page.evaluate(() => [
    ...(window as unknown as { places: Set<string> }).places,
  ]);
  expect(places).toHaveLength(1);
});

test("brings in another section gently, but not a page inside one", async ({
  page,
}) => {
  await createAccount(page, newEmail());
  await tab(page, "Contacts").click();
  await expect(page).toHaveURL("/contacts");
  await watchAnimations(page);

  await tab(page, "Companies").click();
  await expect(page.getByRole("heading", { name: "Companies" })).toBeVisible();
  await expect.poll(() => getSeen(page)).toContain("fade");

  await page.waitForFunction(() => document.getAnimations().length === 0);
  await watchAnimations(page);
  await page.getByRole("link", { name: "Add company" }).click();
  await expect(page).toHaveURL("/companies/new");
  await expect(page.getByLabel("Name")).toBeVisible();
  expect(await getSeen(page)).not.toContain("fade");
});

test("plays the dashboard once, and again after a reload", async ({ page }) => {
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 3);
  await page.goto("/companies");
  const entrance = page.locator("[data-entrance]");

  await tab(page, "Dashboard").click();
  await expect(entrance).toHaveCount(1);
  // The real number is there from the start, whatever is counting up.
  await expect(page.getByRole("link", { name: "Current 3" })).toBeVisible();

  await tab(page, "Companies").click();
  await expect(page).toHaveURL("/companies");
  await tab(page, "Dashboard").click();
  await expect(page.getByRole("link", { name: "Current 3" })).toBeVisible();
  await expect(entrance).toHaveCount(0);

  await page.reload();
  await expect(entrance).toHaveCount(1);
});

test("throws confetti for a new offer and for nothing else", async ({
  page,
}) => {
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 1);
  await page.goto("/applications");
  await page.getByRole("link", { name: "Seeded 001" }).click();
  await expect(button(page, "Change status")).toBeVisible();
  await watchAnimations(page);

  await page.getByLabel("Status", { exact: true }).selectOption("Withdrawn");
  await button(page, "Change status").click();
  await expect(page.getByText("Status changed to Withdrawn.")).toBeVisible();
  expect(await getSeen(page)).not.toContain("confetti");

  await changeStatusToOffer(page);
  expect(await getSeen(page)).toContain("confetti");
  // It cleans up after itself.
  await expect(page.locator("[data-confetti]")).toHaveCount(0);
});

test("crosses out a completed reminder before it slides away", async ({
  page,
}) => {
  await createAccount(page, newEmail());
  await page.goto("/reminders");
  await button(page, "Add a reminder").click();
  await page.getByLabel("What to remember").fill("Call Anna");
  await button(page, "Save reminder").click();
  await expect(page.getByText("Reminder added.")).toBeVisible();
  await watchAnimations(page);

  await button(page, "Complete").click();
  await expect(page.getByText("“Call Anna” moved to Completed.")).toBeVisible();
  const seen = await getSeen(page);
  expect(seen).toContain("strike");
  expect(seen).toContain("leave");
  await expect(page.getByText("Call Anna", { exact: true })).toHaveCSS(
    "opacity",
    "1",
  );
});

test("keeps still for people who ask for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const email = newEmail();
  await createAccount(page, email);
  await seedApplications(email, 1);
  await page.reload();
  await watchAnimations(page);

  await tab(page, "Applications").click();
  await page.getByRole("link", { name: "Seeded 001" }).click();
  // The list has a field with the same name.
  await expect(button(page, "Change status")).toBeVisible();
  await changeStatusToOffer(page);
  await tab(page, "Dashboard").click();
  await expect(page.getByRole("link", { name: "Current 1" })).toBeVisible();
  expect(await getSeen(page)).toEqual([]);

  await page.goto("/");
  await expect(page.getByText("Interview", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
