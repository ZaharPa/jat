import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import { DateTime } from "./date-time";
import { MistakeMark } from "./mistake-mark";

type StatusHistoryProps = {
  /** In the order to show them. */
  entries: {
    id: string;
    previousStatus: ApplicationStatus | null;
    newStatus: ApplicationStatus;
    changedAt: Date;
    recordedAt: Date;
    markedMistakeAt: Date | null;
  }[];
  timezone: string | null | undefined;
  /** Leaves out the controls for marking mistakes. */
  readOnly: boolean;
};

export function StatusHistory({
  entries,
  timezone,
  readOnly,
}: StatusHistoryProps) {
  return (
    <ol className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
      {entries.map((entry) => {
        const isMistake = entry.markedMistakeAt !== null;
        return (
          <li
            key={entry.id}
            className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-3"
          >
            <div id={`entry-${entry.id}`}>
              <p>
                <span className={isMistake ? "line-through" : "font-medium"}>
                  {STATUS_LABELS[entry.newStatus]}
                  {entry.previousStatus &&
                    ` (from ${STATUS_LABELS[entry.previousStatus]})`}
                </span>
                {isMistake && (
                  <span className="ml-2 rounded-full border border-current px-2 py-0.5 text-sm">
                    Mistake
                  </span>
                )}
              </p>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                <DateTime date={entry.changedAt} timezone={timezone} />
                {entry.recordedAt.getTime() !== entry.changedAt.getTime() && (
                  <>
                    , added{" "}
                    <DateTime date={entry.recordedAt} timezone={timezone} />
                  </>
                )}
              </p>
            </div>
            {!readOnly && (
              <MistakeMark
                entryId={entry.id}
                isMistake={isMistake}
                describedBy={`entry-${entry.id}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
