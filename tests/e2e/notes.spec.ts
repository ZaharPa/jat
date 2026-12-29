import { expect, type Page } from "@playwright/test";
import { createAccount, newEmail, test } from "../support/accounts";

// So short that part of the page is out of sight.
test.use({ viewport: { width: 1300, height: 480 } });

const section = (page: Page) => page.getByRole("region", { name: "Notes" });
const notes = (page: Page) => section(page).getByRole("listitem");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function addNote(page: Page, text: string) {
  await button(page, "Add a note").click();
  await expect(page.getByLabel("New note")).toBeFocused();
  await page.getByLabel("New note").fill(text);
  await button(page, "Save note").click();
  await expect(section(page).getByText("Note added.")).toBeInViewport();
}

test.beforeEach(async ({ page }) => {
  await createAccount(page, newEmail());
  await page.goto("/applications/new");
  await page.getByLabel("New company’s name").fill("Acme");
  await page.getByLabel("Job title").fill("Developer");
  await button(page, "Save").click();
  await page.getByRole("link", { name: "Developer" }).click();
  await expect(section(page).getByText("No notes yet.")).toBeVisible();
});

test("adds, sorts, edits and deletes notes", async ({ page }) => {
  await addNote(page, "First <b>bold</b>\nsecond line");
  await expect(button(page, "Add a note")).toBeFocused();
  // HTML shows as it was typed.
  await expect(notes(page).getByText("First <b>bold</b>")).toBeVisible();
  await expect(notes(page).locator("b")).toHaveCount(0);
  await addNote(page, "Second, with **bold** text");
  await expect(notes(page).locator("strong")).toHaveText("bold");
  await expect(notes(page).first()).toContainText("Second, with bold text");
  await expect(notes(page)).toHaveText([/^Second/, /^First/]);
  await expect(notes(page).filter({ hasText: "changed" })).toHaveCount(0);

  // Cancelling keeps the old text.
  const first = notes(page).filter({ hasText: "First" });
  await first.getByRole("button", { name: "Edit note" }).click();
  await page.getByLabel("Edit note").fill("Dropped");
  await button(page, "Cancel").click();
  await expect(first.getByRole("button", { name: "Edit note" })).toBeFocused();

  await first.getByRole("button", { name: "Edit note" }).click();
  await expect(page.getByLabel("Edit note")).toHaveValue(
    "First <b>bold</b>\nsecond line",
  );
  await page.getByLabel("Edit note").fill("First, edited");
  await button(page, "Save note").click();
  await expect(first).toContainText("changed");
  await expect(notes(page)).toHaveText([/^Second/, /^First, edited/]);

  await page.getByLabel("Sort notes by").selectOption("Last changed");
  await expect(notes(page)).toHaveText([/^First, edited/, /^Second/]);
  await page.reload();
  await expect(notes(page)).toHaveText([/^First, edited/, /^Second/]);
  await expect(page.getByLabel("Sort notes by")).toHaveValue("changed");

  await first.getByRole("button", { name: "Delete note" }).click();
  await expect(page.getByText("Delete this note?")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Delete")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Delete").click();
  await expect(notes(page)).toHaveText([/^Second/]);
});

test("says why a note was not saved and keeps what was typed", async ({
  page,
  context,
}) => {
  await addNote(page, "Existing");
  await button(page, "Add a note").click();
  await page.getByLabel("New note").fill("   ");
  await button(page, "Save note").click();
  await expect(
    page.getByText("Write something in the note."),
  ).toBeInViewport({ ratio: 1 });
  await page.getByLabel("New note").fill("Typed");

  const other = await context.newPage();
  await other.goto(page.url());
  await button(other, "Archive").click();
  // Archived notes can be read, but not changed.
  await expect(notes(other)).toHaveText([/^Existing/]);
  for (const name of ["Add a note", "Edit note", "Delete note"]) {
    await expect(button(other, name)).toHaveCount(0);
  }

  await button(page, "Save note").click();
  await expect(
    page.getByText("Not saved. This application is archived."),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel("New note")).toHaveValue("Typed");

  await button(page, "Delete note").click();
  await button(page, "Delete").click();
  await expect(
    page.getByText("Not deleted. This application is archived."),
  ).toBeInViewport({ ratio: 1 });

  await button(other, "Restore").click();
  await expect(button(other, "Add a note")).toBeVisible();
  await button(page, "Save note").click();
  await expect(notes(page)).toHaveText([/^Typed/, /^Existing/]);
});
