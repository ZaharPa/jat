import type { Metadata } from "next";
import Link from "next/link";
import { DateTime } from "@/components/date-time";
import { ImportForm } from "@/components/import-form";
import { TimezoneForm } from "@/components/timezone-form";
import type { Tone } from "@/components/tones";
import { requireUser } from "@/lib/auth/session";
import { DEMO_HOURS, isDemoUser } from "@/lib/demo/demo-user";
import { TIMEZONES } from "@/lib/time/timezones";

export const metadata: Metadata = { title: "Settings | JAT" };

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <>
      <h1 className="page-title">Settings</h1>
      <div className="-mb-7 flex flex-col">
        <SettingsPart id="times" heading="Times" tone="yellow">
          <TimezoneForm timezone={user.timezone ?? ""} timezones={TIMEZONES} />
          <p className="text-sm text-muted">
            Time when this page loaded:{" "}
            <DateTime date={new Date()} timezone={user.timezone} />
          </p>
        </SettingsPart>
        <SettingsPart id="your-data" heading="Your data" tone="blue">
          <p>
            Download everything you keep in JAT as one JSON file: your profile,
            companies, contacts, reminders, and applications with all their
            records, including archived ones.
          </p>
          <p className="text-sm text-muted">
            The file does not contain your password, but it does contain your
            notes and your contacts’ details, so keep it somewhere private.
          </p>
          {/* Not a Link, which could load the file before it is asked for. Without
              the download attribute, a signed-out user gets the sign-in page
              instead of a file with that page in it. */}
          <a href="/settings/export" className="btn btn-raised">
            Download my data
          </a>
          <Link href="/privacy" className="link text-sm">
            What JAT does with your data
          </Link>
        </SettingsPart>
        {isDemoUser(user) ? (
          <SettingsPart id="demo" heading="Demo" tone="red">
            <p>
              Loading a data file and deleting the account are off in the demo.
              Everything in it is deleted {DEMO_HOURS} hours after it was opened.
            </p>
          </SettingsPart>
        ) : (
          <>
            <SettingsPart
              id="load-data"
              heading="Load data from a file"
              tone="violet"
            >
              <p>
                Choose a file that you downloaded from JAT, from this account or
                another one. JAT adds what you do not have, including things you
                deleted after downloading it. What you already have stays as it is.
              </p>
              <p className="text-sm text-muted">
                Your name, email and settings do not change. Nothing is added to
                applications that are archived here.
              </p>
              <ImportForm />
            </SettingsPart>
            <SettingsPart id="delete-account" heading="Delete account" tone="red">
              <p>Permanently delete your account and everything you keep in JAT.</p>
              <Link href="/settings/delete-account" className="btn btn-danger">
                Delete my account
              </Link>
            </SettingsPart>
          </>
        )}
      </div>
    </>
  );
}

type SettingsPartProps = {
  id: string;
  heading: string;
  tone: Tone;
  children: React.ReactNode;
};

/** A heading with its settings beside it. */
function SettingsPart({ id, heading, tone, children }: SettingsPartProps) {
  return (
    <section
      aria-labelledby={id}
      className="grid items-start gap-x-9 gap-y-5 border-t-3 border-line py-7 lg:grid-cols-[1fr_2fr]"
    >
      <div
        data-tone={tone}
        className="slab slab-small justify-self-start px-3.5 py-1.5"
      >
        <h2 id={id} className="tone-text text-xl font-extrabold">
          {heading}
        </h2>
      </div>
      <div className="flex max-w-prose flex-col items-start gap-4">
        {children}
      </div>
    </section>
  );
}
