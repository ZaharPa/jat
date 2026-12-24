import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

const rows = (page: Page) => page.getByRole("main").getByRole("listitem");
const save = (page: Page) =>
  page.getByRole("button", { name: "Save", exact: true }).click();
const alert = (page: Page) => page.locator("form").getByRole("alert");

async function addCompany(page: Page, name: string) {
  await page.goto("/companies/new");
  await page.getByLabel("Name").fill(name);
  await save(page);
}

test("adds, edits and deletes a company", async ({ page }) => {
  await createAccount(page, newEmail());
  await page.getByRole("link", { name: "Companies" }).click();
  await expect(page.getByText("You have no companies yet.")).toBeVisible();

  await page.getByRole("link", { name: "Add company" }).click();
  await page.getByLabel("Name").fill("Acme");
  await page.getByLabel("Website").fill("not a website");
  await page.getByLabel("Location").fill("Kyiv");
  await page.getByLabel("Notes").fill("First line\nSecond line");
  await save(page);

  // A refused form keeps what was typed.
  await expect(alert(page)).toContainText("Enter a website address");
  await expect(page.getByLabel("Notes")).toHaveValue("First line\nSecond line");
  await page.getByLabel("Website").fill("acme.com");
  await save(page);

  await expect(page).toHaveURL("/companies");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Kyiv");
  await expect(page.getByRole("link", { name: "acme.com" })).toHaveAttribute(
    "href",
    "https://acme.com/",
  );

  await page.getByRole("link", { name: "Acme", exact: true }).click();
  await expect(page.getByLabel("Notes")).toHaveValue("First line\nSecond line");
  await page.getByLabel("Name").fill("Acme Labs");
  await page.getByLabel("Location").fill("");
  await save(page);
  await expect(page).toHaveURL("/companies");
  await expect(rows(page)).toContainText("Acme Labs");
  await expect(rows(page)).not.toContainText("Kyiv");

  await page.getByRole("link", { name: "Acme Labs" }).click();
  await page.getByRole("button", { name: "Delete company" }).click();
  await page.getByRole("button", { name: "Keep" }).click();
  await page.getByRole("button", { name: "Delete company" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL("/companies");
  await expect(page.getByText("You have no companies yet.")).toBeVisible();
});

test("warns about a matching name but still lets the user save it", async ({
  page,
}) => {
  // So short that the top and bottom of the form are not visible together.
  await page.setViewportSize({ width: 1300, height: 480 });
  await createAccount(page, newEmail());
  await addCompany(page, "Acme");
  await expect(page).toHaveURL("/companies");
  await addCompany(page, "Globex");
  await expect(page).toHaveURL("/companies");

  await addCompany(page, "ACME");
  const saveAnyway = page.getByRole("button", { name: "Save anyway" });
  await expect(alert(page)).toContainText("already have a company named “Acme”");
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel("Name")).toHaveValue("ACME");

  // Only "Save anyway" accepts the name, not Save or Enter again.
  for (const saveAgain of [
    () => save(page),
    () => page.getByLabel("Name").press("Enter"),
  ]) {
    const answered = page.waitForResponse(
      (response) => response.request().method() === "POST",
    );
    await saveAgain();
    await answered;
    await expect(alert(page)).toBeInViewport({ ratio: 1 });
    await expect(page).toHaveURL("/companies/new");
  }

  // Accepting one name does not accept another.
  await page.getByLabel("Name").fill("globex");
  await saveAnyway.click();
  await expect(alert(page)).toContainText("named “Globex”");
  await page.goto("/companies");
  await expect(rows(page)).toHaveCount(2);

  await addCompany(page, "ACME");
  await saveAnyway.click();
  await expect(page).toHaveURL("/companies");
  await expect(rows(page)).toHaveCount(3);

  // Editing the rest of a company does not repeat the warning.
  await page.getByRole("link", { name: "ACME", exact: true }).click();
  await page.getByLabel("Location").fill("Lviv");
  await save(page);
  await expect(page).toHaveURL("/companies");
  await expect(page.getByText("Lviv")).toBeVisible();

  // Renaming a company to a name in use warns too.
  await page.getByRole("link", { name: "Globex" }).click();
  await page.getByLabel("Name").fill("acme");
  await save(page);
  await expect(alert(page)).toContainText("already have a company");
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
  await page.goto("/companies");
  await expect(page.getByRole("link", { name: "Globex" })).toBeVisible();
});

test("hides another user's company", async ({ page, browser }) => {
  await createAccount(page, newEmail());
  await addCompany(page, "Acme");
  await page.getByRole("link", { name: "Acme" }).click();
  await expect(page).toHaveURL(/\/edit$/);
  const url = page.url();

  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": "10.99.99.99" },
  });
  const other = await context.newPage();
  await createAccount(other, newEmail());
  // The same name in another workspace gives no warning.
  await addCompany(other, "Acme");
  await expect(other).toHaveURL("/companies");

  for (const address of [url, "/companies/wrong/edit"]) {
    expect((await other.goto(address))?.status()).toBe(404);
    await expect(other.getByLabel("Name")).toHaveCount(0);
  }
  await context.close();
});
