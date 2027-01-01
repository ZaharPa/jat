import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { requireUser } from "@/lib/auth/session";
import { isDemoUser } from "@/lib/demo/demo-user";

export const metadata: Metadata = { title: "Delete account | JAT" };

export default async function DeleteAccountPage() {
  const user = await requireUser();
  // It has no password to confirm with, and is deleted by itself.
  if (isDemoUser(user)) redirect("/settings");

  return (
    <div className="flex max-w-prose flex-col gap-4">
      <h1 className="page-title">Delete account</h1>
      <p className="[overflow-wrap:anywhere]">
        This deletes the account of <strong>{user.email}</strong> with all its
        applications, including archived ones, and all companies, contacts,
        interviews, assessments, notes and reminders. It also signs you out on
        every device.
      </p>
      <p>
        <strong>This cannot be undone.</strong> If you want a copy, first{" "}
        {/* Not a Link, for the reasons on the settings page. */}
        <a href="/settings/export" className="link">
          download your data
        </a>
        .
      </p>
      <DeleteAccountForm />
    </div>
  );
}
