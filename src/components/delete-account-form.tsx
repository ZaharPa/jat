"use client";

import Link from "next/link";
import { useActionState } from "react";
import { deleteAccount } from "@/lib/auth/actions";
import { Field } from "./field";

export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState(deleteAccount, {});

  return (
    <form action={formAction} className="flex max-w-sm flex-col gap-4">
      <Field
        label="Your password"
        name="password"
        type="password"
        autoComplete="current-password"
        error={state.error}
      />
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-red-700 bg-red-700 px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          Delete my account
        </button>
        <Link
          href="/settings"
          className="rounded-md border border-zinc-400 px-4 py-2 font-medium dark:border-zinc-600"
        >
          Keep my account
        </Link>
      </div>
    </form>
  );
}
