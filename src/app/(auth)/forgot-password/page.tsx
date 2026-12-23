import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Forgot your password? | JAT" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Forgot your password?
      </h1>
      <p>Enter your email and we will send you a link to set a new one.</p>
      <ForgotPasswordForm />
      <p className="text-sm">
        <Link href="/sign-in" className="font-medium underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
