import type { Metadata } from "next";
import { DateTime } from "@/components/date-time";
import { TimezoneForm } from "@/components/timezone-form";
import { requireUser } from "@/lib/auth/session";
import { TIMEZONES } from "@/lib/time/timezones";

export const metadata: Metadata = { title: "Settings | JAT" };

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <TimezoneForm timezone={user.timezone ?? ""} timezones={TIMEZONES} />
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Time when this page loaded:{" "}
        <DateTime date={new Date()} timezone={user.timezone} />
      </p>
    </>
  );
}
