"use client";

import { useActionState, useState } from "react";

const buttonClass =
  "rounded-md border px-3 py-1 text-sm font-medium disabled:opacity-60";

type ConfirmDeleteProps = {
  label: string;
  /** Says what will be deleted. */
  question: React.ReactNode;
  /** A Server Action that deletes it, or says why not. */
  action: () => Promise<{ error?: string }>;
  /** The ID of an element that says which one, if the page has several. */
  describedBy?: string;
  /** The button that confirms. */
  confirmLabel?: string;
};

/** A delete button that asks for confirmation in place. */
export function ConfirmDelete({
  label,
  question,
  action,
  describedBy,
  confirmLabel = "Delete",
}: ConfirmDeleteProps) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState<{ error?: string }>(
    action,
    {},
  );

  if (!confirming) {
    return (
      <button
        type="button"
        aria-describedby={describedBy}
        onClick={() => setConfirming(true)}
        className={`${buttonClass} self-start border-red-700 text-red-700 dark:border-red-400 dark:text-red-400`}
      >
        {label}
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="flex max-w-lg flex-col gap-3"
    >
      <div role="alert" className="text-sm [overflow-wrap:anywhere]">
        {state.error ?? question}
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className={`${buttonClass} border-red-700 bg-red-700 text-white`}
        >
          {confirmLabel}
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
