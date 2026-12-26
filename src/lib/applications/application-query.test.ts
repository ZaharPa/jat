import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUERY,
  getApplicationsHref,
  isNarrowed,
  parseApplicationQuery,
  type ApplicationQuery,
} from "./application-query";

const full: ApplicationQuery = {
  show: "archived",
  search: "R&D 100% розробник",
  status: "INTERVIEW",
  workArrangement: "REMOTE",
  employmentType: "FULL_TIME",
  sort: "applied-oldest",
  page: 3,
};

describe("parseApplicationQuery", () => {
  it("reads back every address it can produce", () => {
    for (const query of [full, DEFAULT_QUERY]) {
      const url = new URL(getApplicationsHref(query), "http://localhost");
      const params = Object.fromEntries(url.searchParams);
      expect(parseApplicationQuery(params)).toEqual(query);
    }
  });

  it("ignores values that do not exist", () => {
    for (const value of ["wrong", "saved", "toString", "__proto__", ""]) {
      const params = {
        show: value,
        status: value,
        workArrangement: value,
        employmentType: value,
        sort: value,
        page: value,
      };
      expect(parseApplicationQuery(params)).toEqual(DEFAULT_QUERY);
    }
  });

  it("starts at page 1 unless the page is a sensible whole number", () => {
    for (const page of ["0", "-1", "1.5", "1e3", "99999999999999999999"]) {
      expect(parseApplicationQuery({ page }).page).toBe(1);
    }
    expect(parseApplicationQuery({ page: "12" }).page).toBe(12);
  });

  it("tidies the search and uses the first of repeated values", () => {
    expect(parseApplicationQuery({ search: "  a\0b " }).search).toBe("ab");
    expect(parseApplicationQuery({ search: "x".repeat(999) }).search).toBe(
      "x".repeat(200),
    );
    expect(parseApplicationQuery({ status: ["OFFER", "SAVED"] }).status).toBe(
      "OFFER",
    );
  });
});

it("leaves defaults out of the address", () => {
  expect(getApplicationsHref(DEFAULT_QUERY)).toBe("/applications");
  expect(getApplicationsHref({ ...DEFAULT_QUERY, status: "OFFER" })).toBe(
    "/applications?status=OFFER",
  );
});

it("counts the search and filters as narrowing, but not the list or order", () => {
  expect(
    isNarrowed({ ...DEFAULT_QUERY, show: "archived", sort: "title", page: 2 }),
  ).toBe(false);
  for (const name of [
    "search",
    "status",
    "workArrangement",
    "employmentType",
  ] as const) {
    expect(isNarrowed({ ...DEFAULT_QUERY, [name]: full[name] })).toBe(true);
  }
});
