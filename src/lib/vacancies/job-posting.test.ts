import { expect, it } from "vitest";
import { readJobPosting } from "./job-posting";

const job = {
  "@context": "https://schema.org/",
  "@type": "JobPosting",
  title: "Web developer",
  description: "<p>Build <b>pages</b></p><ul><li>React</li></ul>",
  hiringOrganization: { "@type": "Organization", name: "Fish &amp; Co" },
  employmentType: "FULL_TIME",
  jobLocationType: "TELECOMMUTE",
  jobLocation: {
    "@type": "Place",
    address: { addressLocality: "Kyiv", addressRegion: "Kyiv", addressCountry: { name: "Ukraine" } },
  },
  baseSalary: {
    currency: "EUR",
    value: { minValue: 2000, maxValue: "2800.50", unitText: "MONTH" },
  },
};
const read = (...items: unknown[]) =>
  readJobPosting(items.map((item) => JSON.stringify(item)));
const readFields = (fields: object) => {
  const { suggestions = {} } = read({ "@type": "JobPosting", ...fields }) ?? {};
  return Object.fromEntries(
    Object.entries(suggestions).map(([field, { value }]) => [field, value]),
  );
};

it("reads a job's fields", () => {
  expect(read({ "@type": "WebSite" }, job)?.description).toBe("Build pages\n\n- React");
  expect(readFields(job)).toEqual({
    jobTitle: "Web developer",
    newCompanyName: "Fish & Co",
    location: "Kyiv, Ukraine",
    workArrangement: "REMOTE",
    employmentType: "FULL_TIME",
    salaryMin: "2000",
    salaryMax: "2800.5",
    salaryCurrency: "EUR",
    salaryPeriod: "MONTH",
  });
  expect(read([{ "@graph": [job] }])?.suggestions.jobTitle).toEqual({
    value: "Web developer",
    source: "vacancy",
  });
});

it("reads other ways that sites write them", () => {
  expect(read({ ...job, description: "&lt;p&gt;One&lt;/p&gt;&lt;p&gt;Two&lt;/p&gt;" })?.description).toBe(
    "One\n\nTwo",
  );
  expect(
    readFields({
      hiringOrganization: "Globex",
      jobLocation: [{ address: "Lviv" }, { address: { addressLocality: "Kyiv" } }],
      employmentType: ["part-time"],
      baseSalary: { currency: "usd", value: 50, unitText: "Hour" },
    }),
  ).toEqual({
    newCompanyName: "Globex",
    location: "Lviv; Kyiv",
    employmentType: "PART_TIME",
    salaryMin: "50",
    salaryMax: "50",
    salaryCurrency: "USD",
    salaryPeriod: "HOUR",
  });
});

it("leaves out what is unclear or wrong", () => {
  const salary = (value: object) => readFields({ baseSalary: { currency: "EUR", value } });
  expect(salary({ minValue: 0, maxValue: 0, unitText: "YEAR" })).toEqual({});
  expect(salary({ minValue: 9, maxValue: 5, unitText: "YEAR" })).toEqual({});
  expect(salary({ value: 500, unitText: "WEEK" })).toEqual({});
  expect(
    readFields({
      title: "a".repeat(201),
      hiringOrganization: null,
      jobLocation: [{}, 5],
      employmentType: ["FULL_TIME", "PART_TIME"],
      jobLocationType: "constructor",
      baseSalary: { currency: "€", value: {} },
    }),
  ).toEqual({});
  expect(readFields({ employmentType: "constructor" })).toEqual({});
});

it("finds no job on other pages or lists of jobs", () => {
  expect(read(job, job)).toBeNull();
  expect(read(null, 5, [], { "@graph": null })).toBeNull();
  expect(readJobPosting(["{broken"])).toBeNull();
});
