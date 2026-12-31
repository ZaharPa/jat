import type { Metadata } from "next";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Delete account | JAT" };

export default async function DeleteAccountPage() {
  const user = await requireUser();

  return (
    <div className="flex max-w-prose flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Delete account</h1>
      <p className="[overflow-wrap:anywhere]">
        This deletes the account of <strong>{user.email}</strong> with all its
        applications, including archived ones, and all companies, contacts,
        interviews, assessments, notes and reminders. It also signs you out on
        every device.
      </p>
      <p>
        <strong>This cannot be undone.</strong> If you want a copy, first{" "}
        {/* Not a Link, for the reasons on the settings page. */}
        <a href="/settings/export" className="font-medium underline">
          download your data
        </a>
        .
      </p>
      <DeleteAccountForm />
    </div>
  );
}
