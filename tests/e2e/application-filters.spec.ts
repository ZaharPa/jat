import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { seedApplications } from "../support/seed-applications";

const rows = (page: Page) => page.getByRole("main").locator("tbody tr");
const titles = (page: Page) => rows(page).getByRole("link");
const count = (page: Page) => page.getByRole("status");
const search = (page: Page) => page.getByRole("searchbox");
const list = (page: Page, label: string) =>
  page.getByRole("search").getByLabel(label, { exact: true });

// So short that a long set of controls would push the results out of sight.
test.use({ viewport: { width: 1300, height: 480 } });

let email: string;
test.beforeEach(async ({ page }) => {
  email = newEmail();
  await createAccount(page, email);
});

async function addApplication(
  page: Page,
  company: string,
  title: string,
  status: string,
  arrangement: string,
) {
  await page.goto("/applications/new");
  const companies = page.getByLabel("Company", { exact: true });
  await companies.selectOption("Add a new company");
  await page.getByLabel("New company’s name").fill(company);
  await page.getByLabel("Job title").fill(title);
  await page.getByLabel("Status").selectOption(status);
  await page.getByLabel("Work arrangement").selectOption(arrangement);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL("/applications");
}

test("searches, filters and sorts together, and keeps it all in the address", async ({
  page,
}) => {
  await page.goto("/applications");
  await expect(page.getByText("You have no applications yet.")).toBeVisible();
  await expect(page.getByRole("search")).toHaveCount(0);

  await addApplication(page, "Acme", "Developer", "Saved", "Remote");
  await addApplication(page, "Globex", "Designer", "Withdrawn", "Remote");
  await addApplication(page, "Initech", "Data developer", "Saved", "Hybrid");
  await expect(count(page)).toHaveText("3 applications");
  await expect(rows(page).first()).toBeInViewport({ ratio: 1 });

  await search(page).fill("developer");
  await search(page).press("Enter");
  await expect(titles(page)).toHaveText(["Data developer", "Developer"]);
  await expect(count(page)).toHaveText("2 applications found");
  await expect(search(page)).toBeFocused();

  // Choosing from a list needs no button.
  await list(page, "Sort by").selectOption("Company, A to Z");
  await expect(titles(page)).toHaveText(["Developer", "Data developer"]);
  // Unlike a person, selectOption does not move the focus.
  await list(page, "Work arrangement").focus();
  await list(page, "Work arrangement").selectOption("Hybrid");
  await expect(titles(page)).toHaveText(["Data developer"]);
  await expect(count(page)).toHaveText("1 application found");
  await expect(list(page, "Work arrangement")).toBeFocused();

  await page.reload();
  await expect(titles(page)).toHaveText(["Data developer"]);
  await expect(search(page)).toHaveValue("developer");
  await expect(list(page, "Work arrangement")).toHaveValue("HYBRID");
  await expect(list(page, "Sort by")).toHaveValue("company");

  // Back undoes the last choice, in the form too.
  await page.goBack();
  await expect(titles(page)).toHaveText(["Developer", "Data developer"]);
  await expect(list(page, "Work arrangement")).toHaveValue("");

  // Opening an application and going back keeps the results.
  await page.getByRole("link", { name: "Data developer" }).click();
  await expect(page).toHaveURL(/\/applications\/[^/?]+$/);
  await page.goBack();
  await expect(titles(page)).toHaveText(["Developer", "Data developer"]);
  await expect(search(page)).toHaveValue("developer");

  await list(page, "Status").selectOption("Offer");
  await expect(count(page)).toHaveText(
    "No applications match your search and filters.",
  );
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.getByRole("link", { name: "Clear search and filters" }).click();
  await expect(titles(page)).toHaveText([
    "Developer",
    "Designer",
    "Data developer",
  ]);
  await expect(search(page)).toHaveValue("");
  await expect(list(page, "Status")).toHaveValue("");
  await expect(list(page, "Sort by")).toHaveValue("company");
});

test("splits a long list into pages and starts a new search at the first", async ({
  page,
}) => {
  await seedApplications(email, 30);
  await page.goto("/applications?sort=title");
  await expect(rows(page)).toHaveCount(25);
  await expect(count(page)).toHaveText("30 applications");

  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(rows(page)).toHaveCount(5);
  await expect(titles(page).first()).toHaveText("Seeded 026");
  await expect(page.getByRole("link", { name: "Next" })).toHaveCount(0);

  await search(page).fill("seeded 0");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  await expect(titles(page).first()).toHaveText("Seeded 001");
});

test("opens addresses with wrong values without failing", async ({ page }) => {
  await seedApplications(email, 1);
  for (const params of [
    "status=wrong&sort=toString&page=99",
    "status=SAVED&status=OFFER&page=-1",
    "search=%00",
  ]) {
    expect((await page.goto(`/applications?${params}`))?.status()).toBe(200);
    await expect(rows(page)).toHaveCount(1);
  }
});
