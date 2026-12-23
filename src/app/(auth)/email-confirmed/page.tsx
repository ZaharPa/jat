import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Confirm your email | JAT" };

/** Where confirmation links end. Better Auth adds `error` if one fails. */
export default async function EmailConfirmedPage({
  searchParams,
}: PageProps<"/email-confirmed">) {
  const failed = (await searchParams).error !== undefined;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        {failed ? "This link does not work" : "Email confirmed"}
      </h1>
      <p>
        {failed
          ? "It may have expired. Sign in to get a new one."
          : "You can now sign in."}
      </p>
      <p>
        <Link href="/sign-in" className="font-medium underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
