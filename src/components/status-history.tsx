import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import { DateTime } from "./date-time";
import { MistakeMark } from "./mistake-mark";
import { STATUS_TONES } from "./tones";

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
    <ol className="rows">
      {entries.map((entry) => {
        const isMistake = entry.markedMistakeAt !== null;
        return (
          <li
            key={entry.id}
            className="row flex flex-wrap items-start justify-between gap-x-6 gap-y-1"
          >
            <div id={`entry-${entry.id}`}>
              <p>
                <span
                  data-tone={STATUS_TONES[entry.newStatus]}
                  className={`pill ${isMistake ? "line-through opacity-70" : ""}`}
                >
                  {STATUS_LABELS[entry.newStatus]}
                  {entry.previousStatus &&
                    ` (from ${STATUS_LABELS[entry.previousStatus]})`}
                </span>
                {isMistake && <span className="ml-2 font-bold">Mistake</span>}
              </p>
              <p className="pt-1 text-sm">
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
