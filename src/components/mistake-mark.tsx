"use client";

import { useState, useTransition } from "react";
import { saveMistake } from "@/lib/applications/status-actions";

const buttonClass =
  "rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium disabled:opacity-60 dark:border-zinc-600";

type MistakeMarkProps = {
  entryId: string;
  isMistake: boolean;
  /** The ID of the element that says which entry this is. */
  describedBy: string;
};

/** Marks a history entry as a mistake after confirming, or removes the mark. */
export function MistakeMark({
  entryId,
  isMistake,
  describedBy,
}: MistakeMarkProps) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const save = (newValue: boolean) =>
    startTransition(async () => {
      const result = await saveMistake(entryId, newValue);
      setError(result.error);
      if (!result.error) setConfirming(false);
    });

  return (
    <div className="flex flex-col items-start gap-2">
      {confirming && !isMistake ? (
        <>
          <p role="alert" className="text-sm">
            Mark this entry as a mistake? It stays in the history, but
            statistics will ignore it. The current status does not change.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() => save(true)}
              className={buttonClass}
            >
              Mark as mistake
            </button>
            <button
              type="button"
              // Focus moves here, so a second press of Enter marks nothing.
              autoFocus
              onClick={() => setConfirming(false)}
              className={buttonClass}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          disabled={pending}
          aria-describedby={describedBy}
          onClick={() => (isMistake ? save(false) : setConfirming(true))}
          className="text-sm underline disabled:opacity-60"
        >
          {isMistake ? "Remove mistake mark" : "Mark as mistake"}
        </button>
      )}
      <p
        role="alert"
        className="text-sm text-red-700 empty:hidden dark:text-red-400"
      >
        {error}
      </p>
    </div>
  );
}
