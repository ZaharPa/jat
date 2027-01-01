"use client";

import { SignedOutFolder } from "@/components/signed-out-folder";

/** For unexpected errors. The details are only in the server's log. */
export default function ErrorPage() {
  return (
    <SignedOutFolder>
      <h1 className="page-title text-3xl!">Something went wrong</h1>
      <p>JAT could not show this page. Try again in a minute.</p>
      <p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn btn-primary"
        >
          Try again
        </button>
      </p>
    </SignedOutFolder>
  );
}
