"use client";

import { useState } from "react";
import { removeInterview } from "@/lib/interviews/actions";
import {
  formatDuration,
  getMeetingUrl,
  type InterviewInput,
} from "@/lib/interviews/interview-input";
import {
  INTERVIEW_TYPE_LABELS,
  OUTCOME_LABELS,
} from "@/lib/interviews/options";
import { ConfirmDelete } from "./confirm-delete";
import { DateTime } from "./date-time";
import { InterviewForm } from "./interview-form";
import { OUTCOME_TONES } from "./tones";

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
      <li className="row">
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
    <li className="row flex flex-wrap items-start justify-between gap-x-6 gap-y-1 [overflow-wrap:anywhere]">
      <div className="min-w-0 basis-60 grow">
        <div id={summaryId}>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="item-title">
              {INTERVIEW_TYPE_LABELS[interview.type]}
              {typeDescription && `: ${typeDescription}`}
            </span>
            <span data-tone={OUTCOME_TONES[interview.outcome]} className="pill">
              {OUTCOME_LABELS[interview.outcome]}
            </span>
          </p>
          <p>
            <DateTime date={interview.scheduledAt} timezone={timezone} />
            {durationMinutes !== null &&
              ` · ${formatDuration(durationMinutes)}`}
          </p>
        </div>
        {location && (
          <p>
            {meetingUrl ? (
              <a
                href={meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="link"
              >
                {location}
              </a>
            ) : (
              location
            )}
          </p>
        )}
      </div>
      {!readOnly && (
        <div className="flex flex-wrap items-start gap-x-4">
          <button
            type="button"
            // Keyboard users continue from here when the form closes.
            autoFocus={wasEdited}
            aria-describedby={summaryId}
            onClick={() => setIsEditing(true)}
            className="action"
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
