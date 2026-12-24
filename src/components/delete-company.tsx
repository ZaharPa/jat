"use client";

import { useState } from "react";
import { removeCompany } from "@/lib/companies/actions";

const buttonClass =
  "rounded-md border px-3 py-1 text-sm font-medium disabled:opacity-60";

/** A delete button that asks for confirmation in place. */
export function DeleteCompany({ id, name }: { id: string; name: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={`${buttonClass} self-start border-red-700 text-red-700 dark:border-red-400 dark:text-red-400`}
      >
        Delete company
      </button>
    );
  }

  return (
    <form
      action={removeCompany.bind(null, id)}
      className="flex max-w-lg flex-col gap-3"
    >
      <p role="alert" className="text-sm break-words">
        Delete “{name}”? This cannot be undone.
      </p>
      <div className="flex gap-3">
        <button
          type="submit"
          className={`${buttonClass} border-red-700 bg-red-700 text-white`}
        >
          Delete
        </button>
        <button
          type="button"
          // Focus moves here, so a second press of Enter deletes nothing.
          autoFocus
          onClick={() => setConfirming(false)}
          className={`${buttonClass} border-zinc-400 dark:border-zinc-600`}
        >
          Keep
        </button>
      </div>
    </form>
  );
}
