import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Account deleted | JAT" };

export default function AccountDeletedPage() {
  return (
    <>
      <h1 className="page-title text-3xl!">Account deleted</h1>
      <p>Your account and everything you kept in JAT have been deleted.</p>
      <p>
        <Link href="/" className="link">
          Go to the start page
        </Link>
      </p>
    </>
  );
}
