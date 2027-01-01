import type { Activity } from "./dashboard";

/** What the dashboard shows first: the next interview, or else what is next. */
export function pickNextUp(upcoming: Activity[]): Activity | undefined {
  return upcoming.find(({ kind }) => kind === "interview") ?? upcoming[0];
}

/** Says what an activity is in a few words, such as Technical interview at Acme. */
export function getHeadline({ kind, title, application }: Activity): string {
  if (kind === "reminder") return title;
  // The user's own description says more than Other does.
  const name = title.replace(/^Other: /, "");
  const company = application?.company.name;
  if (kind === "assessment") {
    return `${name === "Other" ? "Assessment" : name} for ${company}`;
  }
  const isNamed = /\b(screen|interview)$/i.test(name);
  return `${isNamed ? name : `${name} interview`} at ${company}`;
}
