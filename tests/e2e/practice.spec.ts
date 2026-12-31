import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { forgetAiRequests } from "../support/ai-requests";

// So short that most of the page is out of sight.
test.use({ viewport: { width: 1000, height: 480 } });

const section = (page: Page) =>
  page.getByRole("region", { name: "Interview preparation" });
const type = (page: Page) => section(page).getByLabel("Type of interview");
const questions = (page: Page) => section(page).getByRole("listitem");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const saved = (page: Page) => section(page).getByText("Questions saved.");

async function addApplication(page: Page, description: string) {
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await page.getByLabel("Job description").fill(description);
  await button(page, "Save").click();
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(section(page)).toBeVisible();
}

async function changeDescription(page: Page, description: string) {
  const address = page.url();
  await page.goto(`${address}/edit`);
  await page.getByLabel("Job description").fill(description);
  await button(page, "Save").click();
  await expect(page).toHaveURL(address);
}

test.beforeEach(async ({ page }) => {
  await forgetAiRequests();
  await createAccount(page, newEmail());
});

test("writes, keeps, replaces and deletes questions for a type of interview", async ({
  page,
}) => {
  await addApplication(page, "You need React.");
  await expect(section(page).getByText("description to Groq")).toBeVisible();
  await type(page).selectOption("Technical");
  await button(page, "Get practice questions").click();
  await expect(saved(page)).toBeInViewport({ ratio: 1 });
  await expect(questions(page)).toHaveCount(8);
  await expect(
    page.getByRole("heading", { name: "Interview preparation" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(questions(page).first()).toBeInViewport({ ratio: 1 });
  await expect(section(page).getByText("Written by AI on")).toBeVisible();

  // The advice is closed at first. Only real words of the job are quoted.
  const first = questions(page).nth(0);
  await expect(first).toContainText("why <b>React</b>?");
  await expect(first.getByText("Tip 1")).toBeHidden();
  await first.locator("summary").click();
  await expect(first.getByText("Tip 1")).toBeVisible();
  await expect(first.getByText("Based on “You need React”")).toBeVisible();
  await questions(page).nth(1).locator("summary").click();
  await expect(questions(page).nth(1).getByText("Tip 2")).toBeVisible();
  await expect(section(page).getByText("Java")).toHaveCount(0);

  // Another type has none yet, and the saved ones are still there afterwards.
  await type(page).selectOption("Final");
  await expect(questions(page)).toHaveCount(0);
  await expect(button(page, "Get practice questions")).toBeVisible();
  await page.reload();
  await expect(type(page)).toHaveValue("TECHNICAL");
  const before = await questions(page).first().innerText();

  await button(page, "New questions").click();
  await expect(page.getByText("Replace these 8 questions")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Keep").click();
  await expect(button(page, "New questions")).toBeFocused();
  await expect(questions(page).first()).toContainText(before);
  await button(page, "New questions").click();
  await button(page, "Replace").click();
  await expect(saved(page)).toBeInViewport({ ratio: 1 });
  await expect(questions(page).first()).not.toContainText(before);
  await expect(questions(page)).toHaveCount(8);

  await button(page, "Delete questions").click();
  await button(page, "Delete").click();
  await expect(questions(page)).toHaveCount(0);
  await expect(saved(page)).toHaveCount(0);
  await page.reload();
  await expect(button(page, "Get practice questions")).toBeVisible();
});

test("starts with the type of the next interview", async ({ page }) => {
  await addApplication(page, "You need React.");
  const interviews = page.getByRole("region", { name: "Interviews", exact: true });
  await button(page, "Add an interview").click();
  await interviews.getByLabel("Type", { exact: true }).selectOption("Behavioral");
  const nextYear = new Date().getFullYear() + 1;
  await interviews.getByLabel("Date and time").fill(`${nextYear}-07-20T10:15`);
  await button(page, "Save interview").click();
  await expect(interviews.getByText("Interview added.")).toBeVisible();

  await page.reload();
  await expect(type(page)).toHaveValue("BEHAVIORAL");
});

test("needs to know more than the job title", async ({ page }) => {
  await addApplication(page, "");
  await expect(button(page, "Get practice questions")).toHaveCount(0);
  await section(page).getByRole("link", { name: "add the job description" }).click();
  await page.getByLabel("Job description").fill("a".repeat(20_000));
  await button(page, "Save").click();
  await expect(section(page).getByText("only its start is sent")).toBeVisible();
  await button(page, "Get practice questions").click();
  await expect(questions(page)).toHaveCount(8);
});

test("keeps the questions when the AI service fails or the application is archived", async ({
  page,
}) => {
  await addApplication(page, "You need React. FAKE_WAIT");
  await button(page, "Get practice questions").click();
  await expect(section(page).getByText("Writing questions.")).toBeInViewport({ ratio: 1 });
  await expect(type(page)).toBeDisabled();
  await expect(questions(page)).toHaveCount(8);

  await changeDescription(page, "FAKE_FAILURE");
  await button(page, "New questions").click();
  await button(page, "Replace").click();
  await expect(
    section(page).getByText("The AI service did not answer."),
  ).toBeInViewport({ ratio: 1 });
  await expect(questions(page)).toHaveCount(8);

  await button(page, "Archive").click();
  await expect(button(page, "Restore")).toBeVisible();
  await expect(questions(page)).toHaveCount(8);
  await expect(type(page).getByRole("option")).toHaveText(["Phone screen"]);
  for (const name of ["New questions", "Delete questions"]) {
    await expect(button(page, name)).toHaveCount(0);
  }
});
