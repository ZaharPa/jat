import { expect, it } from "vitest";
import { ApplicationStatus } from "@/generated/prisma/enums";
import { suggestsInterviewStatus } from "./options";

it("suggests the Interview status only for earlier statuses", () => {
  const suggested = Object.values(ApplicationStatus).filter((status) =>
    suggestsInterviewStatus(status, "PENDING"),
  );
  expect(suggested).toEqual(["SAVED", "APPLIED"]);
});

it("suggests nothing for a cancelled interview", () => {
  expect(suggestsInterviewStatus("SAVED", "CANCELLED")).toBe(false);
  expect(suggestsInterviewStatus("SAVED", "FAILED")).toBe(true);
});
