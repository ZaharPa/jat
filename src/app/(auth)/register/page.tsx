import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth/session";
import { areEmailsOn } from "@/lib/email/emails-on";

export const metadata: Metadata = { title: "Create an account | JAT" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <>
      <h1 className="page-title text-3xl!">Create your account</h1>
      {!areEmailsOn() && (
        <p>
          JAT cannot send emails yet, so a forgotten password cannot be reset.
          Keep yours somewhere safe.
        </p>
      )}
      <RegisterForm />
      <p className="text-sm">
        <Link href="/privacy" className="link">
          What JAT does with your data
        </Link>
      </p>
    </>
  );
}
