"use client";

import { useState } from "react";
import { removeAssessment } from "@/lib/assessments/actions";
import type { AssessmentInput } from "@/lib/assessments/assessment-input";
import {
  ASSESSMENT_STATUS_LABELS,
  ASSESSMENT_TYPE_LABELS,
} from "@/lib/assessments/options";
import { AssessmentForm } from "./assessment-form";
import { ConfirmDelete } from "./confirm-delete";
import { DateTime } from "./date-time";

type AssessmentItemProps = {
  assessment: AssessmentInput & { id: string };
  timezone: string | null | undefined;
  /** Leaves out the controls for changing it. */
  readOnly: boolean;
};

/** An assessment in a list, with controls for editing and deleting it. */
export function AssessmentItem({
  assessment,
  timezone,
  readOnly,
}: AssessmentItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [wasEdited, setWasEdited] = useState(false);
  const { type, typeDescription, deadline, status } = assessment;
  const summaryId = `assessment-${assessment.id}`;

  if (isEditing && !readOnly) {
    return (
      <li className="py-3">
        <AssessmentForm
          target={{ assessmentId: assessment.id }}
          assessment={assessment}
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
            {ASSESSMENT_TYPE_LABELS[type]}
            {typeDescription && `: ${typeDescription}`}
          </span>
          <span className="rounded-full border border-current px-2 py-0.5 text-xs">
            {ASSESSMENT_STATUS_LABELS[status]}
          </span>
        </p>
        <p className="text-sm">
          {deadline ? (
            <>
              Deadline: <DateTime date={deadline} timezone={timezone} />
            </>
          ) : (
            "No deadline"
          )}
        </p>
      </div>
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
            Edit assessment
          </button>
          <ConfirmDelete
            label="Delete assessment"
            question="Delete this assessment? This cannot be undone."
            action={removeAssessment.bind(null, assessment.id)}
            describedBy={summaryId}
          />
        </div>
      )}
    </li>
  );
}
