import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import { formatDateOnly } from "@/lib/time/format";

export type ApplicationOption = { id: string; label: string };

type Application = {
  id: string;
  jobTitle: string;
  status: ApplicationStatus;
  appliedOn: Date | null;
  company: { name: string };
};

/**
 * Names applications for a list to choose from. Users can apply for the same job
 * twice, so equal names also get their status and date.
 */
export function getApplicationOptions(
  applications: Application[],
): ApplicationOption[] {
  const getName = ({ jobTitle, company }: Application) =>
    `${jobTitle} at ${company.name}`;
  const counts = new Map<string, number>();
  for (const application of applications) {
    const name = getName(application);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  return applications.map((application) => {
    const { id, status, appliedOn } = application;
    const name = getName(application);
    if (counts.get(name) === 1) return { id, label: name };
    const date = appliedOn ? `, applied ${formatDateOnly(appliedOn)}` : "";
    return { id, label: `${name} (${STATUS_LABELS[status]}${date})` };
  });
}
