"use client";

import { useActionState, useState } from "react";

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
  /** For a whole page's subject, rather than one item in a list. */
  prominent?: boolean;
};

/** A delete button that asks for confirmation in place. */
export function ConfirmDelete({
  label,
  question,
  action,
  describedBy,
  confirmLabel = "Delete",
  prominent = false,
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
        className={prominent ? "btn btn-danger self-start" : "action"}
      >
        {label}
      </button>
    );
  }

  return (
    <form action={formAction} className="flex max-w-lg flex-col gap-3">
      <div role="alert" className="[overflow-wrap:anywhere]">
        {state.error ?? question}
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn btn-danger">
          {confirmLabel}
        </button>
        <button
          type="button"
          // Focus moves here, so a second press of Enter deletes nothing.
          autoFocus
          onClick={() => setConfirming(false)}
          className="btn min-h-12"
        >
          Keep
        </button>
      </div>
    </form>
  );
}
