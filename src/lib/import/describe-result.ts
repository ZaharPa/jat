import type { ImportCounts, ImportResult } from "./import-workspace";

/** One and many, in the order they are shown. */
const NAMES: Record<keyof ImportCounts, [string, string]> = {
  applications: ["application", "applications"],
  companies: ["company", "companies"],
  contacts: ["contact", "contacts"],
  interviews: ["interview", "interviews"],
  assessments: ["assessment", "assessments"],
  notes: ["note", "notes"],
  practiceSets: ["set of practice questions", "sets of practice questions"],
  links: ["contact link", "contact links"],
  reminders: ["reminder", "reminders"],
};

/** Says what was added, such as "Added 2 applications and 1 company." */
export function describeResult({ added, leftOut }: ImportResult): string {
  const kinds = Object.keys(NAMES) as (keyof ImportCounts)[];
  const parts = kinds
    .filter((kind) => added[kind] > 0)
    .map((kind) => {
      const [one, many] = NAMES[kind];
      return `${added[kind].toLocaleString("en")} ${added[kind] === 1 ? one : many}`;
    });
  const sentences = [];
  if (parts.length > 0) {
    sentences.push(`Added ${new Intl.ListFormat("en").format(parts)}.`);
  } else if (leftOut === 0) {
    sentences.push("Nothing was added, because you already have everything in this file.");
  } else {
    sentences.push("Nothing was added.");
  }
  if (leftOut > 0) {
    const records = leftOut === 1 ? "1 record was" : `${leftOut.toLocaleString("en")} records were`;
    sentences.push(
      `${records} left out, because the application is archived. To add them, restore it and load the file again.`,
    );
  }
  return sentences.join(" ");
}
