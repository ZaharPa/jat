import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth/session";
import { areEmailsOn } from "@/lib/email/emails-on";

export const metadata: Metadata = { title: "Sign in | JAT" };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <>
      <h1 className="page-title text-3xl!">Sign in to JAT</h1>
      <SignInForm />
      {areEmailsOn() && (
        <p className="text-sm">
          <Link href="/forgot-password" className="link">
            Forgot your password?
          </Link>
        </p>
      )}
    </>
  );
}
