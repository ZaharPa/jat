import { describe, expect, it } from "vitest";
import { readSuggestions } from "./suggestions";

const vacancy = `Frontend Developer
Globex works hybrid from Kyiv. Full-time.
€2,000 to €2,800 a month.
You will build our online store. You need React and SQL.`;

const nothing = { value: null, quote: null };
const empty = {
  jobTitle: null,
  company: null,
  location: null,
  workArrangement: nothing,
  employmentType: nothing,
  salary: { min: null, max: null, quote: null },
  salaryCurrency: nothing,
  salaryPeriod: nothing,
  responsibilities: [],
  requirements: [],
};
const salary = {
  salary: { min: 2000, max: 2800, quote: "€2,000 to €2,800" },
  salaryCurrency: { value: "EUR", quote: "€2,000" },
  salaryPeriod: { value: "MONTH", quote: "a month" },
};
const read = (answer: object) => readSuggestions({ ...empty, ...answer }, vacancy);

it("reads every value and says where it comes from", () => {
  const amount = { source: "vacancy", quote: "€2,000 to €2,800" };
  expect(
    read({
      jobTitle: "frontend developer",
      company: "Globex",
      location: "Kyiv",
      workArrangement: { value: "HYBRID", quote: "works hybrid" },
      employmentType: { value: "FULL_TIME", quote: "Full-time" },
      ...salary,
      responsibilities: [{ text: "Build the store", quote: "build our online store" }],
      requirements: [
        { text: "- React", quote: "React" },
        { text: "SQL", quote: "SQL" },
      ],
    }),
  ).toEqual({
    jobTitle: { value: "Frontend Developer", source: "vacancy" },
    newCompanyName: { value: "Globex", source: "vacancy" },
    location: { value: "Kyiv", source: "vacancy" },
    workArrangement: { value: "HYBRID", source: "ai", quote: "works hybrid" },
    employmentType: { value: "FULL_TIME", source: "ai", quote: "Full-time" },
    salaryMin: { value: "2000", ...amount },
    salaryMax: { value: "2800", ...amount },
    salaryCurrency: { value: "EUR", source: "ai", quote: "€2,000" },
    salaryPeriod: { value: "MONTH", source: "ai", quote: "a month" },
    responsibilities: { value: "- Build the store", source: "ai" },
    requirements: { value: "- React\n- SQL", source: "ai" },
  });
});

it("leaves out what the vacancy does not state", () => {
  expect(read({})).toEqual({});
});

describe("drops what the vacancy cannot prove", () => {
  it.each<[string, object]>([
    ["an invented title", { jobTitle: "Backend Developer" }],
    ["a completed location", { location: "Kyiv, Ukraine" }],
    [
      "a choice with an invented quote",
      { workArrangement: { value: "REMOTE", quote: "fully remote" } },
    ],
    ["a choice without a quote", { workArrangement: { value: "REMOTE", quote: null } }],
    [
      "a choice JAT does not have",
      { employmentType: { value: "GIG", quote: "Full-time" } },
    ],
    [
      "list items with invented quotes",
      { requirements: [{ text: "Ten years of Java", quote: "10 years of Java" }] },
    ],
    [
      "a calculated amount",
      { salary: { min: 24000, max: null, quote: "€2,000 to €2,800" } },
    ],
    ["amounts without a quote", { salary: { min: 2000, max: 2800, quote: null } }],
    [
      "amounts that are mixed up",
      { salary: { min: 2800, max: 2000, quote: "€2,000 to €2,800" } },
    ],
    [
      "a currency and a period without an amount",
      { ...salary, salary: empty.salary },
    ],
  ])("%s", (_name, answer) => {
    expect(read(answer)).toEqual({});
  });

  it("a currency the quote does not name", () => {
    const found = read({
      ...salary,
      salaryCurrency: { value: "USD", quote: "€2,000" },
    });
    expect(found).toHaveProperty("salaryMin");
    expect(found).not.toHaveProperty("salaryCurrency");
  });
});

it("leaves out a title that is too long for the form", () => {
  const title = "a".repeat(201);
  expect(readSuggestions({ ...empty, jobTitle: title }, title)).toEqual({});
});

it("keeps the first 6 items of a list", () => {
  const requirements = Array.from({ length: 9 }, (_, index) => ({
    text: `Skill ${index}`,
    quote: "React",
  }));
  expect(read({ requirements })?.requirements?.value.split("\n")).toHaveLength(6);
});

it.each([
  ["text", "Globex"],
  ["null", null],
  ["an empty object", {}],
  ["a list that is text", { ...empty, requirements: "React" }],
  ["a salary that is a number", { ...empty, salary: 2000 }],
])("refuses an answer that is %s", (_name, answer) => {
  expect(readSuggestions(answer, vacancy)).toBeNull();
});
