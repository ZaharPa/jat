import { expect, it } from "vitest";
import type { Activity } from "./dashboard";
import { getHeadline, pickNextUp } from "./headline";

const make = (kind: Activity["kind"], title: string): Activity => ({
  id: title,
  kind,
  title,
  at: new Date("2027-01-01T10:00:00Z"),
  application: { id: "1", jobTitle: "Developer", company: { name: "Acme" } },
});

it("picks the next interview, or else whatever is next", () => {
  const reminder = make("reminder", "Call Anna");
  const first = make("interview", "Technical");
  expect(pickNextUp([reminder, first, make("interview", "Final")])).toBe(first);
  expect(pickNextUp([reminder])).toBe(reminder);
  expect(pickNextUp([])).toBeUndefined();
});

it.each([
  ["interview", "Technical", "Technical interview at Acme"],
  ["interview", "Phone screen", "Phone screen at Acme"],
  ["interview", "Other", "Other interview at Acme"],
  ["interview", "Other: System design", "System design interview at Acme"],
  ["assessment", "Take-home", "Take-home for Acme"],
  ["assessment", "Other", "Assessment for Acme"],
  ["reminder", "Call Anna", "Call Anna"],
] as const)("describes the %s “%s”", (kind, title, headline) => {
  expect(getHeadline(make(kind, title))).toBe(headline);
});
