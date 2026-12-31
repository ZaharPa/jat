import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { forgetAiRequests } from "../support/ai-requests";

// So short that most of the form is out of sight.
test.use({ viewport: { width: 1000, height: 480 } });

const FRONTEND = `Frontend Developer at Globex
Full-time, two days a week in the office.
€2,000 to €2,800 a month.
You will build new pages. You need React.`;
const BACKEND = "Backend Developer at Initech in Kyiv";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const field = (page: Page, label: string) => page.getByLabel(label);
const company = (page: Page) => page.getByLabel("Company", { exact: true });
const newCompany = (page: Page) => page.getByLabel("New company’s name");
const filledIn = (page: Page) => page.getByText("Filled in, not saved yet.");

async function fillIn(page: Page, vacancy: string) {
  await field(page, "Or paste the text of the vacancy").fill(vacancy);
  await button(page, "Fill in the form").click();
}

test.beforeEach(async ({ page }) => {
  await forgetAiRequests();
  await createAccount(page, newEmail());
  await page.goto("/applications/new");
});

test("fills in the form, which the user checks, edits and saves", async ({
  page,
}) => {
  await expect(page.getByText("sends the vacancy to Groq")).toBeVisible();
  await fillIn(page, FRONTEND);

  await expect(filledIn(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("Not found in the vacancy: location.")).toBeVisible();
  await expect(newCompany(page)).toHaveValue("Globex");
  await expect(field(page, "Job title")).toHaveValue("Frontend Developer");
  await expect(field(page, "Location")).toHaveValue("");
  await expect(field(page, "Work arrangement")).toHaveValue("HYBRID");
  await expect(field(page, "Employment type")).toHaveValue("FULL_TIME");
  await expect(field(page, "Minimum")).toHaveValue("2000");
  await expect(field(page, "Maximum")).toHaveValue("2800");
  await expect(field(page, "Currency")).toHaveValue("EUR");
  await expect(field(page, "Period")).toHaveValue("MONTH");
  await expect(field(page, "Main responsibilities")).toHaveValue(
    "- Build <b>new</b> pages",
  );
  // The invented requirement is gone.
  await expect(field(page, "Main requirements")).toHaveValue("- React");
  await expect(field(page, "Job description")).toHaveValue(FRONTEND);
  // JAT never guesses these.
  await expect(field(page, "Status")).toHaveValue("SAVED");
  await expect(field(page, "Application date")).toHaveValue("");

  // Each value says where it comes from, until the user changes it.
  await expect(field(page, "Job title")).toHaveAccessibleDescription(
    "From the vacancy",
  );
  const arrangement = field(page, "Work arrangement");
  await expect(arrangement).toHaveAccessibleDescription(
    "AI interpretation “two days a week in the office”",
  );
  await arrangement.selectOption("Remote");
  await expect(arrangement).toHaveAccessibleDescription("");
  await field(page, "Job title").fill("Web developer");
  await expect(field(page, "Job title")).toHaveAccessibleDescription("");
  await expect(newCompany(page)).toHaveAccessibleDescription("From the vacancy");

  // Nothing is saved until the user saves it.
  const other = await page.context().newPage();
  await other.goto("/applications");
  await expect(other.getByText("You have no applications yet.")).toBeVisible();
  await other.goto("/companies");
  await expect(other.getByText("Globex")).toHaveCount(0);

  await button(page, "Save").click();
  await expect(page).toHaveURL("/applications");
  await page.getByRole("link", { name: "Web developer" }).click();
  const main = page.getByRole("main");
  await expect(main).toContainText("Globex");
  await expect(main).toContainText("Remote");
  await expect(main).toContainText("- Build <b>new</b> pages");
  await expect(main).not.toContainText("AI interpretation");
});

test("keeps what the user entered and replaces an earlier vacancy", async ({
  page,
}) => {
  await field(page, "Location").fill("Lviv");
  await field(page, "Minimum").fill("1");
  await fillIn(page, FRONTEND);
  await expect(filledIn(page)).toBeVisible();
  await expect(field(page, "Location")).toHaveValue("Lviv");
  await expect(field(page, "Minimum")).toHaveValue("1");
  // A salary from two sources would be wrong.
  await expect(field(page, "Maximum")).toHaveValue("");
  await field(page, "Main requirements").fill("Mine");

  await fillIn(page, BACKEND);
  await expect(field(page, "Job title")).toHaveValue("Backend Developer");
  await expect(newCompany(page)).toHaveValue("Initech");
  await expect(field(page, "Work arrangement")).toHaveValue("");
  await expect(field(page, "Main responsibilities")).toHaveValue("");
  await expect(field(page, "Location")).toHaveValue("Lviv");
  await expect(field(page, "Main requirements")).toHaveValue("Mine");
  await expect(field(page, "Job description")).toHaveValue(BACKEND);
});

test("chooses a company the user already has", async ({ page }) => {
  await newCompany(page).fill("GLOBEX");
  await field(page, "Job title").fill("First");
  await button(page, "Save").click();
  await expect(page).toHaveURL("/applications");

  await page.goto("/applications/new");
  await fillIn(page, FRONTEND);
  await expect(filledIn(page)).toBeVisible();
  await expect(company(page).locator("option:checked")).toHaveText("GLOBEX");
  await expect(company(page)).toHaveAccessibleDescription("From the vacancy");
  await expect(newCompany(page)).toHaveCount(0);

  // The other vacancy's company is new.
  await fillIn(page, BACKEND);
  await expect(newCompany(page)).toHaveValue("Initech");
});

test("keeps what the user enters while the AI is reading", async ({ page }) => {
  await fillIn(page, `${FRONTEND}\nFAKE_WAIT`);
  await expect(page.getByText("Reading the vacancy.")).toBeInViewport();
  await newCompany(page).fill("Mine");
  await field(page, "Job title").fill("Typed");

  await expect(filledIn(page)).toBeVisible();
  await expect(newCompany(page)).toHaveValue("Mine");
  await expect(field(page, "Job title")).toHaveValue("Typed");
  await expect(field(page, "Period")).toHaveValue("MONTH");
});

test("says why the form was not filled in, and still works by hand", async ({
  page,
}) => {
  await fillIn(page, " ");
  await expect(page.getByText("Give a link to the vacancy or paste its text first.")).toBeInViewport({
    ratio: 1,
  });
  await fillIn(page, "a".repeat(15_001));
  await expect(page.getByText("to 15,000 characters")).toBeInViewport({ ratio: 1 });
  await fillIn(page, "FAKE_FAILURE");
  await expect(
    page.getByText("The AI service did not answer."),
  ).toBeInViewport({ ratio: 1 });
  await expect(field(page, "Or paste the text of the vacancy")).toHaveValue("FAKE_FAILURE");

  await newCompany(page).fill("Acme");
  await field(page, "Job title").fill("Developer");
  await button(page, "Save").click();
  await expect(page).toHaveURL("/applications");
});

test("fills in the form from a link", async ({ page }) => {
  const link = field(page, "Link to the vacancy");
  await link.fill("jobs.example/frontend");
  await link.press("Enter");

  await expect(filledIn(page)).toBeInViewport({ ratio: 1 });
  await expect(field(page, "Job link")).toHaveValue("https://jobs.example/frontend");
  // The page's own data comes before AI's answer.
  await expect(field(page, "Job title")).toHaveValue("Senior Frontend Developer");
  await expect(field(page, "Location")).toHaveValue("Lviv");
  await expect(newCompany(page)).toHaveValue("Globex");
  await expect(field(page, "Minimum")).toHaveValue("2000");
  const description = field(page, "Job description");
  await expect(description).toHaveValue(/Not a tag: <b>/);
  await expect(description).not.toHaveValue(/Menu|JobPosting/);
  // Ready for another vacancy.
  await expect(link).toHaveValue("");

  await button(page, "Save").click();
  await expect(page).toHaveURL("/applications");
  await page.getByRole("link", { name: "Senior Frontend Developer" }).click();
  await expect(
    page.getByRole("link", { name: "jobs.example/frontend" }),
  ).toHaveAttribute("href", "https://jobs.example/frontend");
});

test("asks for the text when a link does not work, and keeps the link", async ({
  page,
}) => {
  const link = field(page, "Link to the vacancy");
  const text = field(page, "Or paste the text of the vacancy");
  await link.fill("not a link");
  await button(page, "Fill in the form").click();
  await expect(page.getByText("Enter a web address such as")).toBeInViewport({ ratio: 1 });
  await expect(link).toBeFocused();

  await link.fill("https://jobs.example/blocked");
  await button(page, "Fill in the form").click();
  await expect(page.getByText("JAT could not read this page.")).toBeInViewport({ ratio: 1 });
  await expect(text).toBeFocused();
  await expect(field(page, "Job link")).toHaveValue("https://jobs.example/blocked");

  await text.fill(BACKEND);
  await button(page, "Fill in the form").click();
  await expect(field(page, "Job title")).toHaveValue("Backend Developer");
  await expect(field(page, "Job link")).toHaveValue("https://jobs.example/blocked");

  // A link that fails now must not replace the one these values belong to.
  await link.fill("https://jobs.example/other");
  await button(page, "Fill in the form").click();
  await expect(page.getByText("JAT could not read this page.")).toBeVisible();
  await expect(field(page, "Job link")).toHaveValue("https://jobs.example/blocked");
});
