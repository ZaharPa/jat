import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in | JAT" };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/workspace");

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in to JAT</h1>
      <SignInForm />
      <p className="text-sm">
        <Link href="/forgot-password" className="font-medium underline">
          Forgot your password?
        </Link>
      </p>
      <p className="text-sm">
        New to JAT?{" "}
        <Link href="/register" className="font-medium underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
