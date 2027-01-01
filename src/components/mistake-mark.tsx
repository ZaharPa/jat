"use client";

import { useState, useTransition } from "react";
import { saveMistake } from "@/lib/applications/status-actions";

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
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() => save(true)}
              className="btn"
            >
              Mark as mistake
            </button>
            <button
              type="button"
              // Focus moves here, so a second press of Enter marks nothing.
              autoFocus
              onClick={() => setConfirming(false)}
              className="btn"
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
          className="action"
        >
          {isMistake ? "Remove mistake mark" : "Mark as mistake"}
        </button>
      )}
      <p role="alert" className="text-sm font-medium text-error empty:hidden">
        {error}
      </p>
    </div>
  );
}
