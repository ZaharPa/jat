import { describe, expect, it } from "vitest";
import { readFile } from "./read-file";

const NOW = new Date("2026-06-01T12:00:00Z");
const AT = "2026-03-01T10:00:00.000Z";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const times = { createdAt: AT, updatedAt: AT };

const company = { id: id(1), name: "Acme", ...times };
const contact = { id: id(2), companyId: id(1), name: "Olena", ...times };
const entry = { newStatus: "SAVED", changedAt: AT, recordedAt: AT };
const application = {
  id: id(3),
  companyId: id(1),
  jobTitle: "Dev",
  status: "SAVED",
  statusHistory: [entry],
  ...times,
};
const interview = {
  id: id(4),
  type: "FINAL",
  scheduledAt: AT,
  outcome: "PENDING",
  ...times,
};
const reminder = { id: id(5), text: "Call", ...times };
const note = { id: id(6), text: "Hi", ...times };
const question = { question: "Why?", answerTips: "Because", quote: null };
const practiceSet = { type: "FINAL", questions: [question], createdAt: AT };

type Content = Record<string, unknown>;
const read = (content: Content) =>
  readFile(
    JSON.stringify({
      formatVersion: 1,
      companies: [company],
      contacts: [contact],
      applications: [application],
      reminders: [reminder],
      ...content,
    }),
    NOW,
  );
/** Reads a file whose application has these changes. */
const readApplication = (changes: Content) =>
  read({ applications: [{ ...application, ...changes }] });

it("reads a file, with what is not there left empty", () => {
  const { data, error } = read({});
  expect(error).toBeUndefined();
  expect(data).toMatchObject({
    companies: [{ name: "Acme", website: null, createdAt: new Date(AT) }],
    contacts: [{ companyId: id(1), email: null }],
    applications: [
      {
        input: { jobTitle: "Dev", jobUrl: null, appliedOn: null },
        archivedAt: null,
        notes: [],
        statusHistory: [{ previousStatus: null, newStatus: "SAVED" }],
      },
    ],
    reminders: [{ applicationId: null, dueAt: null, completedAt: null }],
  });
});

it("keeps seconds, and ignores fields it does not know", () => {
  const scheduledAt = "2027-01-01T10:20:30.456Z";
  const { data } = readApplication({
    userId: id(99),
    interviews: [{ ...interview, scheduledAt, durationMinutes: 45 }],
  });
  expect(data?.applications[0].interviews[0]).toMatchObject({
    scheduledAt: new Date(scheduledAt),
    durationMinutes: 45,
  });
  expect(JSON.stringify(data)).not.toContain(id(99));
});

it("drops characters that the database cannot store", () => {
  const text = JSON.stringify({
    formatVersion: 1,
    companies: [{ ...company, name: "A\0cme \uD83E" }],
  });
  expect(readFile(text, NOW).data?.companies[0].name).toBe("Acme \uFFFD");
});

it.each(["", "not JSON", "[]", "null", "3", "{}", '{"formatVersion":"1"}'])(
  "refuses what is not a data file: %s",
  (text) => {
    expect(readFile(text, NOW).error).toMatch(/^This is not a JAT data file/);
  },
);

it("refuses a newer format", () => {
  expect(read({ formatVersion: 2 }).error).toMatch(/cannot read/);
});

describe("says which record is wrong", () => {
  it.each<[string, Content, string]>([
    ["no list", { companies: {} }, "The file: “companies” is not a list."],
    ["no record", { companies: ["Acme"] }, "Company 1 is not a record."],
    ["no name", { companies: [{ ...company, name: " " }] }, "Company 1: Enter the company's name."],
    ["a number as a name", { companies: [{ ...company, name: 5 }] }, "Company 1: “name” is not text."],
    [
      "a link that runs code",
      { companies: [{ ...company, website: "javascript://a.b/%0Aalert(1)" }] },
      "Company 1: Enter a website address such as acme.com.",
    ],
    ["no ID", { companies: [{ ...company, id: null }] }, "Company 1: “id” is missing."],
    ["a wrong ID", { companies: [{ ...company, id: "1" }] }, "Company 1: “id” is not an ID."],
    ["the same ID", { companies: [company, company] }, "Two companies in the file have the same ID."],
    ["no time", { reminders: [{ ...reminder, createdAt: "" }] }, "Reminder 1: “createdAt” is missing."],
    [
      "an unreal time",
      { reminders: [{ ...reminder, dueAt: "2026-02-30T10:00:00.000Z" }] },
      "Reminder 1: “dueAt” is not a time.",
    ],
    [
      "a future time",
      { reminders: [{ ...reminder, completedAt: "2026-06-01T12:00:01.000Z" }] },
      "Reminder 1: “completedAt” is in the future.",
    ],
    ["a missing company", { companies: [] }, "Contact “Olena” belongs to a company that is not in the file."],
    [
      "a missing application",
      { reminders: [{ ...reminder, applicationId: id(9) }] },
      "Reminder “Call” belongs to an application that is not in the file.",
    ],
  ])("%s", (_, content, message) => {
    expect(read(content)).toEqual({ error: message });
  });

  it.each<[string, Content, string]>([
    ["no such status", { status: "HIRED" }, "Application 1: Choose a status from the list."],
    ["an amount without a currency", { salaryMin: "5" }, "Application 1: Choose the salary's currency."],
    ["no history", { statusHistory: [] }, "Application 1: The status history is missing."],
    [
      "a future event",
      { statusHistory: [{ ...entry, changedAt: "2027-01-01T00:00:00Z" }] },
      "History entry 1 of Application 1: “changedAt” is in the future.",
    ],
    [
      "an interview without a time",
      { interviews: [interview, { ...interview, scheduledAt: null }] },
      "Interview 2 of Application 1: Enter a date and time.",
    ],
    [
      "a wrong assessment",
      { assessments: [{ ...interview, type: "FINAL", status: "PASSED" }] },
      "Assessment 1 of Application 1: Choose a type.",
    ],
    ["the same note twice", { notes: [note, note] }, "Two notes in the file have the same ID."],
    [
      "wrong questions",
      { practiceSets: [{ ...practiceSet, questions: [{ ...question, quote: 5 }] }] },
      "Practice questions 1 of Application 1: The questions cannot be read.",
    ],
    [
      "two sets of a type",
      { practiceSets: [practiceSet, practiceSet] },
      "Application 1: There are two sets of practice questions of one type.",
    ],
    [
      "a missing contact",
      { contacts: [{ contactId: id(9), createdAt: AT }] },
      "A link of Application “Dev” belongs to a contact that is not in the file.",
    ],
    [
      "a contact linked twice",
      { contacts: [contact, contact].map(() => ({ contactId: id(2), createdAt: AT })) },
      "Application 1: The same contact is linked twice.",
    ],
  ])("%s", (_, changes, message) => {
    expect(readApplication(changes)).toEqual({ error: message });
  });
});
