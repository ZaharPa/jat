import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Set a new password | JAT" };

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
      {typeof token === "string" ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p>This link is incomplete. Copy the whole link from the email.</p>
      )}
      <p className="text-sm">
        <Link href="/forgot-password" className="font-medium underline">
          Request a new link
        </Link>
      </p>
    </>
  );
}
