import type { Metadata } from "next";
import Link from "next/link";
import { DateTime } from "@/components/date-time";
import { ImportForm } from "@/components/import-form";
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

      <section
        aria-labelledby="your-data"
        className="flex max-w-prose flex-col items-start gap-3"
      >
        <h2 id="your-data" className="text-lg font-semibold tracking-tight">
          Your data
        </h2>
        <p>
          Download everything you keep in JAT as one JSON file: your profile,
          companies, contacts, reminders, and applications with all their
          records, including archived ones.
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          The file does not contain your password, but it does contain your notes
          and your contacts’ details, so keep it somewhere private.
        </p>
        {/* Not a Link, which could load the file before it is asked for. Without
            the download attribute, a signed-out user gets the sign-in page
            instead of a file with that page in it. */}
        <a
          href="/settings/export"
          className="rounded-md border border-zinc-400 px-4 py-2 font-medium dark:border-zinc-600"
        >
          Download my data
        </a>
      </section>

      <section
        aria-labelledby="load-data"
        className="flex max-w-prose flex-col items-start gap-3"
      >
        <h2 id="load-data" className="text-lg font-semibold tracking-tight">
          Load data from a file
        </h2>
        <p>
          Choose a file that you downloaded from JAT, from this account or
          another one. JAT adds what you do not have, including things you deleted
          after downloading it. What you already have stays as it is.
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Your name, email and settings do not change. Nothing is added to
          applications that are archived here.
        </p>
        <ImportForm />
      </section>

      <section
        aria-labelledby="delete-account"
        className="flex max-w-prose flex-col items-start gap-3"
      >
        <h2 id="delete-account" className="text-lg font-semibold tracking-tight">
          Delete account
        </h2>
        <p>Permanently delete your account and everything you keep in JAT.</p>
        <Link
          href="/settings/delete-account"
          className="rounded-md border border-red-700 px-4 py-2 font-medium text-red-700 dark:border-red-400 dark:text-red-400"
        >
          Delete my account
        </Link>
      </section>
    </>
  );
}
