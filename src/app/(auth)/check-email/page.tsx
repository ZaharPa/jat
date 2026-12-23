import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Check your email | JAT" };

export default function CheckEmailPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
      <p>We have sent you an email. Open it to continue.</p>
      <p className="text-sm">
        Nothing there after a few minutes? Check your spam folder, or{" "}
        <Link href="/sign-in" className="font-medium underline">
          sign in
        </Link>{" "}
        to get a new link.
      </p>
    </>
  );
}
