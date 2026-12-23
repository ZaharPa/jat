import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { signIn } from "@/lib/auth/actions";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in | JAT" };

export default async function SignInPage() {
  if (await getCurrentUser()) redirect("/workspace");

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in to JAT</h1>
      <AuthForm action={signIn} mode="sign-in" />
      <p className="text-sm">
        New to JAT?{" "}
        <Link href="/register" className="font-medium underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
