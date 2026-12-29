"use client";

import { useState } from "react";
import { removeInterview } from "@/lib/interviews/actions";
import {
  formatDuration,
  getMeetingUrl,
  type InterviewInput,
} from "@/lib/interviews/interview-input";
import { INTERVIEW_TYPE_LABELS, OUTCOME_LABELS } from "@/lib/interviews/options";
import { ConfirmDelete } from "./confirm-delete";
import { DateTime } from "./date-time";
import { InterviewForm } from "./interview-form";

type InterviewItemProps = {
  interview: InterviewInput & { id: string };
  timezone: string | null | undefined;
  /** Leaves out the controls for changing it. */
  readOnly: boolean;
};

/** An interview in a list, with controls for editing and deleting it. */
export function InterviewItem({
  interview,
  timezone,
  readOnly,
}: InterviewItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [wasEdited, setWasEdited] = useState(false);
  const { typeDescription, durationMinutes, location } = interview;
  const summaryId = `interview-${interview.id}`;
  const meetingUrl = location && getMeetingUrl(location);

  if (isEditing && !readOnly) {
    return (
      <li className="py-3">
        <InterviewForm
          target={{ interviewId: interview.id }}
          interview={interview}
          timezone={timezone}
          onClose={() => {
            setWasEdited(true);
            setIsEditing(false);
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 py-3 [overflow-wrap:anywhere]">
      <div id={summaryId} className="flex flex-col gap-2">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium">
            {INTERVIEW_TYPE_LABELS[interview.type]}
            {typeDescription && `: ${typeDescription}`}
          </span>
          <span className="rounded-full border border-current px-2 py-0.5 text-xs">
            {OUTCOME_LABELS[interview.outcome]}
          </span>
        </p>
        <p className="text-sm">
          <DateTime date={interview.scheduledAt} timezone={timezone} />
          {durationMinutes !== null && ` · ${formatDuration(durationMinutes)}`}
        </p>
      </div>
      {location && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {meetingUrl ? (
            <a
              href={meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {location}
            </a>
          ) : (
            location
          )}
        </p>
      )}
      {!readOnly && (
        <div className="flex flex-wrap items-start gap-3">
          <button
            type="button"
            // Keyboard users continue from here when the form closes.
            autoFocus={wasEdited}
            aria-describedby={summaryId}
            onClick={() => setIsEditing(true)}
            className="rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium dark:border-zinc-600"
          >
            Edit interview
          </button>
          <ConfirmDelete
            label="Delete interview"
            question="Delete this interview? This cannot be undone."
            action={removeInterview.bind(null, interview.id)}
            describedBy={summaryId}
          />
        </div>
      )}
    </li>
  );
}
