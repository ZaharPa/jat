import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { register } from "@/lib/auth/actions";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Create an account | JAT" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/workspace");

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <AuthForm action={register} mode="register" />
      <p className="text-sm">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
