import type { Metadata } from "next";
import Link from "next/link";
import { SignedOutFolder } from "@/components/signed-out-folder";

export const metadata: Metadata = { title: "Page not found | JAT" };

/** For wrong addresses and for records that are deleted or someone else's. */
export default function NotFound() {
  return (
    <SignedOutFolder>
      <h1 className="page-title text-3xl!">Page not found</h1>
      <p>This page does not exist, or what it showed was deleted.</p>
      <p>
        <Link href="/dashboard" className="link">
          Go to the dashboard
        </Link>
      </p>
    </SignedOutFolder>
  );
}
