import type { Metadata } from "next";
import { AddReminder } from "@/components/reminder-form";
import { ReminderLists } from "@/components/reminder-lists";
import { listCurrentApplications } from "@/lib/applications/applications";
import { requireUser } from "@/lib/auth/session";
import { getApplicationOptions } from "@/lib/reminders/application-options";
import { listReminders } from "@/lib/reminders/reminders";

export const metadata: Metadata = { title: "Reminders | JAT" };

export default async function RemindersPage() {
  const user = await requireUser();
  const [sections, applications] = await Promise.all([
    listReminders(user.id),
    listCurrentApplications(user.id),
  ]);
  const options = getApplicationOptions(applications);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Reminders</h1>
      <AddReminder applications={options} timezone={user.timezone} />
      <ReminderLists
        sections={sections}
        applications={options}
        timezone={user.timezone}
      />
    </>
  );
}
