import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// Applications are in a table and companies in a list.
const rows = (page: Page) => page.getByRole("main").locator("tbody tr, li");
const save = (page: Page) =>
  page.getByRole("button", { name: "Save", exact: true }).click();
const alert = (page: Page) => page.locator("form").getByRole("alert");
const company = (page: Page) => page.getByLabel("Company", { exact: true });
const newCompany = (page: Page) => page.getByLabel("New company’s name");

// So short that most of the form is out of sight.
test.use({ viewport: { width: 1300, height: 480 } });

test.beforeEach(async ({ page }) => {
  await createAccount(page, newEmail());
});

async function addFirstApplication(page: Page) {
  await page.goto("/applications/new");
  await newCompany(page).fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await save(page);
  await expect(page).toHaveURL("/applications");
}

test("adds an application with a new company, then blocks deleting it", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Applications" }).click();
  await expect(page.getByText("You have no applications yet.")).toBeVisible();
  await page.getByRole("link", { name: "Add application" }).click();

  // Without companies, the form starts with a new one.
  await newCompany(page).fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await page.getByLabel("Status").selectOption("Interview");
  await page.getByLabel("Application date").fill("2026-12-20");
  await page.getByLabel("Work arrangement").selectOption("Remote");
  await page.getByLabel("Minimum").fill("2000");
  await page.getByLabel("Maximum").fill("1000");
  await page.getByLabel("Period").selectOption("Per month");
  await page.getByLabel("Job description").fill("First line\nSecond line");
  await save(page);

  // Each problem comes into view, and the form keeps what was typed.
  await expect(alert(page)).toContainText("at least the minimum");
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel("Maximum")).toBeFocused();
  await page.getByLabel("Maximum").fill("3000");
  await save(page);
  await expect(alert(page)).toContainText("currency");
  await expect(page.getByLabel("Status")).toHaveValue("INTERVIEW");
  await expect(page.getByLabel("Work arrangement")).toHaveValue("REMOTE");
  await expect(page.getByLabel("Job description")).toHaveValue(
    "First line\nSecond line",
  );
  await page.getByLabel("Currency").selectOption("EUR");
  await save(page);

  await expect(page).toHaveURL("/applications");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Developer");
  await expect(rows(page)).toContainText("Acme");
  await expect(rows(page)).toContainText("Interview");
  await expect(rows(page)).toContainText("Dec 20, 2026");

  await page.getByRole("link", { name: "Companies" }).click();
  await page.getByRole("link", { name: "Acme" }).click();
  await expect(page.getByText("because it has 1 application.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete company" }),
  ).toHaveCount(0);
});

test("offers the existing company when a new one has its name", async ({
  page,
}) => {
  await addFirstApplication(page);

  // Using the existing company.
  await page.getByRole("link", { name: "Add application" }).click();
  await company(page).selectOption("Add a new company");
  await newCompany(page).fill(" ACME ");
  await page.getByLabel("Job title").fill("Tester");
  await save(page);
  await expect(alert(page)).toContainText("already have a company named “Acme”");
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Use “Acme”" }).click();
  await expect(alert(page)).toHaveCount(0);
  await expect(company(page)).toBeFocused();
  await save(page);
  await expect(page).toHaveURL("/applications");
  await expect(rows(page)).toHaveCount(2);
  await page.goto("/companies");
  await expect(rows(page)).toHaveCount(1);

  // Adding another one, and answering the question about the date after it.
  await page.goto("/applications/new");
  await company(page).selectOption("Add a new company");
  await newCompany(page).fill("Acme");
  await page.getByLabel("Job title").fill("Designer");
  await page.getByLabel("Status").selectOption("Applied");
  await save(page);
  await page.getByRole("button", { name: "Add another and save" }).click();
  await expect(alert(page)).toContainText("When did you apply?");
  await page.getByRole("button", { name: "Save without a date" }).click();
  await expect(page).toHaveURL("/applications");
  await expect(rows(page)).toHaveCount(3);
  await page.goto("/companies");
  await expect(rows(page)).toHaveCount(2);
});

test("asks for a missing application date and lets the user skip it", async ({
  page,
}) => {
  await addFirstApplication(page);

  for (const status of ["Applied", "Rejected"]) {
    await page.goto("/applications/new");
    await company(page).selectOption("Acme");
    await page.getByLabel("Job title").fill(`${status} job`);
    await page.getByLabel("Status").selectOption(status);
    await save(page);

    await expect(alert(page)).toContainText("When did you apply?");
    await expect(alert(page)).toContainText("left out of the response rate");
    await expect(alert(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByLabel("Application date")).toBeInViewport();
    await expect(page.getByLabel("Application date")).toHaveValue("");

    if (status === "Applied") {
      await page.getByLabel("Application date").fill("2026-12-01");
      await page.getByRole("button", { name: "Save with date" }).click();
    } else {
      await page.getByRole("button", { name: "Save without a date" }).click();
    }
    await expect(page).toHaveURL("/applications");
  }

  const row = (title: string) => rows(page).filter({ hasText: title });
  await expect(row("Applied job")).toContainText("Dec 1, 2026");
  await expect(row("Rejected job")).toContainText("Rejected");
  await expect(row("Rejected job")).not.toContainText("2026");
});

test("does not ask for a date when the application was not sent", async ({
  page,
}) => {
  await page.goto("/applications/new");
  await newCompany(page).fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await page.getByLabel("Status").selectOption("Withdrawn");
  await save(page);

  await expect(page).toHaveURL("/applications");
  await expect(rows(page)).toContainText("Withdrawn");
});

test("explains when the chosen company was deleted meanwhile", async ({
  page,
  context,
}) => {
  await page.goto("/companies/new");
  await page.getByLabel("Name").fill("Globex");
  await save(page);
  await expect(page).toHaveURL("/companies");
  await page.goto("/applications/new");

  const other = await context.newPage();
  await other.goto("/companies");
  await other.getByRole("link", { name: "Globex" }).click();
  await other.getByRole("button", { name: "Delete company" }).click();
  await other.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(other.getByText("You have no companies yet.")).toBeVisible();

  await company(page).selectOption("Globex");
  await page.getByLabel("Job title").fill("Developer");
  await save(page);
  await expect(alert(page)).toContainText("no longer exists");
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
});

test("a company that gets an application meanwhile is not deleted", async ({
  page,
  context,
}) => {
  await page.goto("/companies/new");
  await page.getByLabel("Name").fill("Globex");
  await save(page);
  await page.getByRole("link", { name: "Globex" }).click();
  await page.getByRole("button", { name: "Delete company" }).click();

  const other = await context.newPage();
  await other.goto("/applications/new");
  await company(other).selectOption("Globex");
  await other.getByLabel("Job title").fill("Developer");
  await save(other);
  await expect(other).toHaveURL("/applications");

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    page.getByText("Not deleted. This company has applications or contacts."),
  ).toBeVisible();
  await page.goto("/companies");
  await expect(rows(page)).toHaveCount(1);
});

const detail = (page: Page, label: string) =>
  page
    .getByRole("main")
    .locator("dl > div")
    .filter({ has: page.getByText(label, { exact: true }) })
    .getByRole("definition");
const edit = (page: Page) =>
  page.getByRole("link", { name: "Edit", exact: true }).click();

test("opens an application, then fills in, changes and clears its details", async ({
  page,
}) => {
  await addFirstApplication(page);
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(page.getByRole("heading", { name: "Developer" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Acme");
  await expect(page.getByRole("main")).toContainText("Saved");
  await expect(page.getByText("Not set")).toHaveCount(9);
  const address = page.url();

  await edit(page);
  await expect(company(page).locator("option:checked")).toHaveText("Acme");
  await expect(page.getByLabel("Status")).toHaveCount(0);
  await page.getByLabel("Job title").fill("Senior developer");
  await page.getByLabel("Application date").fill("2026-12-20");
  await page.getByLabel("Job link").fill("acme.com/jobs/1");
  await page.getByLabel("Location").fill("Kyiv");
  await page.getByLabel("Work arrangement").selectOption("Hybrid");
  await page.getByLabel("Employment type").selectOption("Contract");
  await page.getByLabel("Minimum").fill("1500.50");
  await page.getByLabel("Period").selectOption("Per month");
  await page.getByLabel("Main responsibilities").fill("- Build apps");
  await page.getByLabel("Main requirements").fill("- React\n- SQL");
  await page.getByLabel("Job description").fill("First line\nSecond line");
  await save(page);

  // The same rules as for a new application, and nothing typed is lost.
  await expect(alert(page)).toContainText("currency");
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel("Location")).toHaveValue("Kyiv");
  await page.getByLabel("Currency").selectOption("EUR");
  await save(page);

  await expect(page).toHaveURL(address);
  await expect(
    page.getByRole("heading", { name: "Senior developer" }),
  ).toBeVisible();
  await expect(detail(page, "Application date")).toHaveText("Dec 20, 2026");
  await expect(detail(page, "Location")).toHaveText("Kyiv");
  await expect(detail(page, "Work arrangement")).toHaveText("Hybrid");
  await expect(detail(page, "Employment type")).toHaveText("Contract");
  await expect(detail(page, "Salary")).toHaveText("From €1,500.50 per month");
  await expect(detail(page, "Job link").getByRole("link")).toHaveAttribute(
    "href",
    "https://acme.com/jobs/1",
  );
  await expect(detail(page, "Main responsibilities")).toHaveText("- Build apps");
  expect(await detail(page, "Main requirements").innerText()).toBe(
    "- React\n- SQL",
  );
  expect(await detail(page, "Job description").innerText()).toBe(
    "First line\nSecond line",
  );

  // The form starts with what was saved, and every optional field can be cleared.
  await edit(page);
  await expect(page.getByLabel("Application date")).toHaveValue("2026-12-20");
  await expect(page.getByLabel("Currency")).toHaveValue("EUR");
  for (const label of [
    "Application date",
    "Job link",
    "Location",
    "Minimum",
    "Main responsibilities",
    "Main requirements",
    "Job description",
  ]) {
    await page.getByLabel(label).fill("");
  }
  for (const label of [
    "Work arrangement",
    "Employment type",
    "Currency",
    "Period",
  ]) {
    await page.getByLabel(label).selectOption("Not set");
  }
  await save(page);
  await expect(page).toHaveURL(address);
  await expect(page.getByText("Not set")).toHaveCount(9);

  // Cancel keeps the saved values.
  await edit(page);
  await page.getByLabel("Job title").fill("Something else");
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Senior developer" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "All applications" }).click();
  await expect(rows(page)).toContainText("Senior developer");
});

test("moves an application to a new company, warning about its name", async ({
  page,
}) => {
  await addFirstApplication(page);
  await page.getByRole("link", { name: "Developer" }).click();
  await edit(page);
  await company(page).selectOption("Add a new company");
  await newCompany(page).fill("ACME");
  await save(page);

  await expect(alert(page)).toContainText("already have a company named “Acme”");
  await expect(alert(page)).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Add another and save" }).click();
  await expect(page).toHaveURL(/\/applications\/[^/]+$/);
  await expect(page.getByRole("main")).toContainText("ACME");
  await page.goto("/companies");
  await expect(rows(page)).toHaveCount(2);
});

test("does not ask about the date when editing a sent application", async ({
  page,
}) => {
  await page.goto("/applications/new");
  await newCompany(page).fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await page.getByLabel("Status").selectOption("Applied");
  await page.getByLabel("Application date").fill("2026-12-20");
  await save(page);
  await page.getByRole("link", { name: "Developer" }).click();
  await edit(page);
  await page.getByLabel("Application date").fill("");
  await save(page);

  await expect(detail(page, "Application date")).toHaveText("Not set");
  await expect(page.getByRole("main")).toContainText("Applied");
});

test("hides another user's application", async ({ page, browser }) => {
  await addFirstApplication(page);
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(page).toHaveURL(/\/applications\/[^/]+$/);
  const url = page.url();

  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": "10.99.99.98" },
  });
  const other = await context.newPage();
  await createAccount(other, newEmail());
  for (const address of [url, "/applications/wrong"]) {
    for (const path of [address, `${address}/edit`]) {
      expect((await other.goto(path))?.status()).toBe(404);
      await expect(other.getByText("Developer")).toHaveCount(0);
    }
  }
  await context.close();
});
