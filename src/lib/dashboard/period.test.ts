import { expect, it } from "vitest";
import { getDashboardHref, parsePeriod, PERIODS, type Period } from "./period";

it("reads back the address of every period", () => {
  for (const period of Object.keys(PERIODS) as Period[]) {
    const url = new URL(getDashboardHref(period), "http://localhost");
    expect(parsePeriod(url.searchParams.get("period") ?? undefined)).toBe(
      period,
    );
  }
});

it("uses 30 days when the address has no known period", () => {
  for (const value of [undefined, "", "31", "ALL", "toString", []]) {
    expect(parsePeriod(value)).toBe("30");
  }
  expect(parsePeriod(["7", "90"])).toBe("7");
});
