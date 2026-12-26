"use client";

import { useState, useTransition } from "react";
import { saveArchived } from "@/lib/applications/actions";

type ArchiveButtonProps = { applicationId: string; isArchived: boolean };

/** Archives an application, or restores an archived one. */
export function ArchiveButton({
  applicationId,
  isArchived,
}: ArchiveButtonProps) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        // Not disabled, because that would take the keyboard's focus away.
        aria-disabled={pending}
        onClick={() => {
          if (pending) return;
          startTransition(async () => {
            setError((await saveArchived(applicationId, !isArchived)).error);
          });
        }}
        className="rounded-md border border-zinc-400 px-4 py-2 font-medium aria-disabled:opacity-60 dark:border-zinc-600"
      >
        {isArchived ? "Restore" : "Archive"}
      </button>
      <p
        role="alert"
        className="text-sm text-red-700 empty:hidden dark:text-red-400"
      >
        {error}
      </p>
    </div>
  );
}
