import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Password changed | JAT" };

export default function PasswordChangedPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Password changed</h1>
      <p>You have been signed out everywhere. Sign in with your new password.</p>
      <p>
        <Link href="/sign-in" className="font-medium underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
