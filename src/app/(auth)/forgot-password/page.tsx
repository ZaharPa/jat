import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ForgotPasswordForm } from "@/components/auth-form";
import { areEmailsOn } from "@/lib/email/emails-on";

export const metadata: Metadata = { title: "Forgot your password? | JAT" };

export default async function ForgotPasswordPage() {
  // Read the setting for each visit, not when JAT is built.
  await connection();
  if (!areEmailsOn()) notFound();

  return (
    <>
      <h1 className="page-title text-3xl!">Forgot your password?</h1>
      <p>Enter your email and we will send you a link to set a new one.</p>
      <ForgotPasswordForm />
      <p className="text-sm">
        <Link href="/sign-in" className="link">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
