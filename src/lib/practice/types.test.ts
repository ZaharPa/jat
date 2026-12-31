import { expect, it } from "vitest";
import { chooseFirstType, isPracticeType } from "./types";

const now = new Date("2026-07-20T12:00:00Z");
const interview = (type: string, day: number, outcome = "PENDING") =>
  ({ type, outcome, scheduledAt: new Date(Date.UTC(2026, 6, day)) }) as Parameters<
    typeof chooseFirstType
  >[0][number];

it("starts with the type of the next pending interview", () => {
  const interviews = [
    interview("FINAL", 28),
    interview("BEHAVIORAL", 25),
    interview("OTHER", 22),
    interview("TECHNICAL", 21, "CANCELLED"),
    interview("PHONE_SCREEN", 1),
  ];
  expect(chooseFirstType(interviews, ["TECHNICAL"], false, now)).toBe("BEHAVIORAL");
});

it("otherwise starts with saved questions", () => {
  expect(chooseFirstType([], ["TECHNICAL"], false, now)).toBe("TECHNICAL");
  expect(chooseFirstType([], [], false, now)).toBe("PHONE_SCREEN");
});

it("chooses only types with saved questions if no others can be made", () => {
  const interviews = [interview("BEHAVIORAL", 25), interview("FINAL", 28)];
  expect(chooseFirstType(interviews, ["TECHNICAL", "FINAL"], true, now)).toBe("FINAL");
  expect(chooseFirstType(interviews, ["TECHNICAL"], true, now)).toBe("TECHNICAL");
});

it("accepts only the listed types", () => {
  expect(isPracticeType("FINAL")).toBe(true);
  for (const type of ["OTHER", "toString", ""]) expect(isPracticeType(type)).toBe(false);
});
