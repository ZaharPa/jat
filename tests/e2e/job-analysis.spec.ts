import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";
import { forgetAiRequests } from "../support/ai-requests";

// Short, like a laptop with browser toolbars, so messages can end up off-screen.
test.use({ viewport: { width: 1000, height: 480 } });

const section = (page: Page) => page.getByRole("region", { name: "AI summary" });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function setDescription(page: Page, text: string) {
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByLabel("Job description").fill(text);
  await button(page, "Save").click();
  await expect(section(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await forgetAiRequests();
  await createAccount(page, newEmail());
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await button(page, "Save").click();
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(section(page)).toContainText("Add a job description");
});

test("makes, replaces and deletes a summary", async ({ page }) => {
  await setDescription(page, "Build apps.\nSecond line.");
  await expect(
    section(page).getByText("This sends the job description to Groq"),
  ).toBeVisible();

  await button(page, "Summarize with AI").click();
  await expect(section(page).getByText("Summarizing.")).toBeInViewport();
  // Shown as text, whatever the AI wrote.
  await expect(
    section(page).getByText("Summary of: Build apps. <b>not bold</b>"),
  ).toBeInViewport();
  await expect(section(page).getByRole("listitem")).toHaveText([
    "React",
    "Nice to have: SQL",
  ]);
  await expect(section(page).getByText("Written by AI")).toBeInViewport();
  await expect(button(page, "Summarize again")).toBeFocused();

  // Saving the form unchanged does not make the summary out of date.
  const outdated = section(page).getByText("has changed since");
  await setDescription(page, "Build apps.\nSecond line.");
  await expect(section(page).getByText("Summary of: Build")).toBeVisible();
  await expect(outdated).toHaveCount(0);

  await setDescription(page, "Fix bugs.");
  await expect(outdated).toBeVisible();
  await button(page, "Summarize again").click();
  await expect(section(page).getByText("Summary of: Fix bugs.")).toBeVisible();
  await expect(outdated).toHaveCount(0);

  await button(page, "Delete summary").click();
  await expect(page.getByText("Delete this summary?")).toBeInViewport({ ratio: 1 });
  await button(page, "Delete").click();
  await expect(button(page, "Summarize with AI")).toBeVisible();
  await page.reload();
  await expect(section(page).getByText("Summary of")).toHaveCount(0);
});

test("says why there is no new summary and keeps the old one", async ({
  page,
}) => {
  await setDescription(page, "Build apps.");
  await button(page, "Summarize with AI").click();
  const summary = section(page).getByText("Summary of: Build apps.");
  await expect(summary).toBeVisible();

  await setDescription(page, "FAKE_FAILURE");
  await button(page, "Summarize again").click();
  await expect(
    section(page).getByText("The AI service did not answer."),
  ).toBeInViewport({ ratio: 1 });
  await expect(summary).toBeVisible();

  await setDescription(page, "a".repeat(15_001));
  await expect(section(page)).toContainText("up to 15,000 characters");
  await expect(button(page, "Summarize again")).toHaveCount(0);

  // Archived summaries can be read, but not changed.
  await button(page, "Archive").click();
  await expect(button(page, "Restore")).toBeVisible();
  await expect(summary).toBeVisible();
  await expect(button(page, "Delete summary")).toHaveCount(0);
});
