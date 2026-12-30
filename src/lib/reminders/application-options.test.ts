import { expect, it } from "vitest";
import { getApplicationOptions } from "./application-options";

it("adds the status and date only to names that repeat", () => {
  const application = {
    jobTitle: "Developer",
    company: { name: "Acme" },
    status: "SAVED",
    appliedOn: null,
  } as const;
  const options = getApplicationOptions([
    { ...application, id: "1" },
    {
      ...application,
      id: "2",
      status: "INTERVIEW",
      appliedOn: new Date("2026-07-20"),
    },
    { ...application, id: "3", company: { name: "Globex" } },
  ]);

  expect(options).toEqual([
    { id: "1", label: "Developer at Acme (Saved)" },
    { id: "2", label: "Developer at Acme (Interview, applied Jul 20, 2026)" },
    { id: "3", label: "Developer at Globex" },
  ]);
});
