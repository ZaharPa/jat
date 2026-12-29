import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// So short that part of the page is out of sight.
test.use({ viewport: { width: 1300, height: 480 } });

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const rows = (page: Page) => page.getByRole("main").getByRole("listitem");
const linked = (page: Page) =>
  page.getByRole("region", { name: "Contacts" }).getByRole("listitem");
const warning = (page: Page) => page.locator("form").getByRole("alert");

async function addContact(page: Page, name: string, email = "") {
  await page.goto("/contacts/new");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await button(page, "Save").click();
}

/** Adds an application and returns the address of its page. */
async function addApplication(page: Page, jobTitle: string) {
  await page.goto("/applications/new");
  await page.getByLabel("Company", { exact: true }).selectOption("new");
  await page.getByLabel("New company’s name").fill(`${jobTitle} Co`);
  await page.getByLabel("Job title").fill(jobTitle);
  await button(page, "Save").click();
  await page.getByRole("link", { name: jobTitle }).click();
  await expect(page.getByRole("heading", { name: jobTitle })).toBeVisible();
  return page.url();
}

async function linkContact(page: Page, option: string, role = "") {
  await button(page, "Link a contact").click();
  await page.getByLabel("Contact", { exact: true }).selectOption(option);
  await page.getByLabel("Role in this application").fill(role);
  await button(page, "Link contact").click();
  await expect(page.getByText("Contact linked.")).toBeInViewport();
}

test.beforeEach(async ({ page }) => {
  await createAccount(page, newEmail());
});

test("adds and edits a contact, whose company then cannot be deleted", async ({
  page,
}) => {
  await page.goto("/companies/new");
  await page.getByLabel("Name").fill("Acme");
  await button(page, "Save").click();
  await page.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByText("You have no contacts yet.")).toBeVisible();

  await page.getByRole("link", { name: "Add contact" }).click();
  await page.getByLabel("Name").fill("Olena");
  await page.getByLabel("Email").fill("olena");
  await page.getByLabel("Notes").fill("Met at a meetup");
  await button(page, "Save").click();
  // A refused form shows the problem and keeps what was typed.
  await expect(page.getByText("Enter an email address")).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByLabel("Email")).toBeFocused();
  await expect(page.getByLabel("Notes")).toHaveValue("Met at a meetup");
  await page.getByLabel("Email").fill("olena@acme.com");
  await button(page, "Save").click();

  // No company is needed.
  await expect(page).toHaveURL("/contacts");
  await expect(rows(page)).toHaveText([/^Olena/]);
  await expect(page.getByRole("link", { name: "olena@acme.com" })).toBeVisible();

  await page.getByRole("link", { name: "Olena", exact: true }).click();
  await expect(page.getByLabel("Notes")).toHaveValue("Met at a meetup");
  await page.getByLabel("Company").selectOption("Acme");
  await page.getByLabel("Job title").fill("Recruiter");
  await page.getByLabel("LinkedIn").fill("linkedin.com/in/olena");
  await button(page, "Save").click();
  await expect(rows(page)).toContainText("Recruiter, Acme");

  await page.goto("/companies");
  await page.getByRole("link", { name: "Acme" }).click();
  await expect(page.getByText("because it has 1 contact.")).toBeVisible();
  await expect(button(page, "Delete company")).toHaveCount(0);
});

test("warns about a matching email but still lets the user save it", async ({
  page,
}) => {
  await addContact(page, "Olena", "olena@acme.com");
  await expect(page).toHaveURL("/contacts");
  await addContact(page, "Olena K", "Olena@ACME.com");
  await expect(warning(page)).toContainText("Your contact “Olena” already has");
  await expect(warning(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel("Name")).toHaveValue("Olena K");

  // Only "Save anyway" accepts the email, not Save again.
  const answered = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await button(page, "Save").click();
  await answered;
  await expect(warning(page)).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveURL("/contacts/new");

  await button(page, "Save anyway").click();
  await expect(page).toHaveURL("/contacts");
  await expect(rows(page)).toHaveCount(2);

  // Editing the rest of a contact does not repeat the warning.
  await page.getByRole("link", { name: "Olena K", exact: true }).click();
  await page.getByLabel("Phone").fill("call me");
  await button(page, "Save").click();
  await expect(page.getByText("Enter a phone number")).toBeInViewport({
    ratio: 1,
  });
  await page.getByLabel("Phone").fill("+380 44 123 45 67");
  await button(page, "Save").click();
  await expect(page).toHaveURL("/contacts");
  await expect(page.getByText("+380 44 123 45 67")).toBeVisible();
});

test("links contacts to an application, changes a role and removes one", async ({
  page,
}) => {
  const address = await addApplication(page, "Developer");
  await expect(page.getByText("You have no contacts to link yet.")).toBeVisible();
  await addContact(page, "Olena");
  await expect(page).toHaveURL("/contacts");
  await addContact(page, "Taras", "taras@acme.com");
  await expect(page).toHaveURL("/contacts");

  await page.goto(address);
  await linkContact(page, "Olena", "Recruiter");
  await expect(button(page, "Link a contact")).toBeFocused();
  await expect(linked(page)).toHaveText([/^Olena · Recruiter/]);

  // A linked contact is not offered again.
  await button(page, "Link a contact").click();
  await expect(page.getByLabel("Contact", { exact: true })).toBeFocused();
  await expect(
    page.getByLabel("Contact", { exact: true }).getByRole("option"),
  ).toHaveText(["Choose a contact", "Taras (taras@acme.com)"]);
  await button(page, "Cancel").click();
  await linkContact(page, "Taras (taras@acme.com)");
  await expect(page.getByText("All your contacts are linked.")).toBeVisible();

  await linked(page).nth(1).getByRole("button", { name: "Add role" }).click();
  await page.getByLabel("Role in this application").fill("Hiring manager");
  await button(page, "Save role").click();
  await expect(linked(page)).toHaveText([
    /^Olena · Recruiter/,
    /^Taras · Hiring manager/,
  ]);

  await linked(page).nth(0).getByRole("button", { name: "Remove contact" }).click();
  await expect(page.getByText("Remove “Olena” from this")).toBeInViewport({
    ratio: 1,
  });
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Remove").click();
  await expect(linked(page)).toHaveText([/^Taras/]);
  await page.goto("/contacts");
  await expect(rows(page)).toHaveCount(2);
});

test("says why a link was not saved when the page is out of date", async ({
  page,
  context,
}) => {
  await addContact(page, "Olena");
  await expect(page).toHaveURL("/contacts");
  await addContact(page, "Taras");
  await expect(page).toHaveURL("/contacts");
  const address = await addApplication(page, "Developer");
  await button(page, "Link a contact").click();
  await page.getByLabel("Contact", { exact: true }).selectOption("Olena");
  await page.getByLabel("Role in this application").fill("Typed");

  const other = await context.newPage();
  await other.goto(address);
  await linkContact(other, "Olena");
  await button(page, "Link contact").click();
  await expect(
    page.getByText("This contact is already linked to this application."),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel("Role in this application")).toHaveValue("Typed");
  await expect(linked(page)).toHaveText([/^Olena/]);

  await button(other, "Archive").click();
  // Archived links can be seen, but not changed.
  await expect(button(other, "Restore")).toBeVisible();
  await expect(linked(other)).toHaveText([/^Olena/]);
  for (const name of ["Link a contact", "Add role", "Remove contact"]) {
    await expect(button(other, name)).toHaveCount(0);
  }
  await page.getByLabel("Contact", { exact: true }).selectOption("Taras");
  await button(page, "Link contact").click();
  await expect(
    page.getByText("Not saved. This application is archived."),
  ).toBeInViewport({ ratio: 1 });
});

test("names the applications before deleting a contact, archived ones too", async ({
  page,
}) => {
  await addContact(page, "Olena");
  await expect(page).toHaveURL("/contacts");
  const current = await addApplication(page, "Developer");
  await linkContact(page, "Olena");
  const archived = await addApplication(page, "Designer");
  await linkContact(page, "Olena");
  await button(page, "Archive").click();
  await expect(button(page, "Restore")).toBeVisible();

  await page.goto("/contacts");
  await page.getByRole("link", { name: "Olena" }).click();
  await button(page, "Delete contact").click();
  const question = page.getByRole("alert").filter({ hasText: "Delete “Olena”" });
  await expect(question).toBeInViewport({ ratio: 1 });
  await expect(question).toContainText("these 2 applications, which stay");
  await expect(question.getByRole("listitem")).toHaveText([
    "Designer at Designer Co (archived)",
    "Developer at Developer Co",
  ]);
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Delete").click();
  await expect(page).toHaveURL("/contacts");
  await expect(page.getByText("You have no contacts yet.")).toBeVisible();

  for (const address of [current, archived]) {
    await page.goto(address);
    await expect(page.getByText("No contacts linked yet.")).toBeVisible();
  }
});

test("hides another user's contact", async ({ page, browser }) => {
  await addContact(page, "Olena", "olena@acme.com");
  await page.getByRole("link", { name: "Olena", exact: true }).click();
  await expect(page).toHaveURL(/\/edit$/);
  const url = page.url();

  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": "10.99.99.98" },
  });
  const other = await context.newPage();
  await createAccount(other, newEmail());
  // The same email in another workspace gives no warning.
  await addContact(other, "Olena", "olena@acme.com");
  await expect(other).toHaveURL("/contacts");

  for (const address of [url, "/contacts/wrong/edit"]) {
    expect((await other.goto(address))?.status()).toBe(404);
    await expect(other.getByLabel("Name")).toHaveCount(0);
  }
  await context.close();
});
