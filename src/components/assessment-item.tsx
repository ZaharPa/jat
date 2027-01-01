"use client";

import { useState } from "react";
import { removeAssessment } from "@/lib/assessments/actions";
import type { AssessmentInput } from "@/lib/assessments/assessment-input";
import {
  ASSESSMENT_STATUS_LABELS,
  ASSESSMENT_TYPE_LABELS,
} from "@/lib/assessments/options";
import { AssessmentForm } from "./assessment-form";
import { OUTCOME_TONES } from "./tones";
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
      <li className="row">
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
    <li className="row flex flex-wrap items-start justify-between gap-x-6 gap-y-1 [overflow-wrap:anywhere]">
      <div id={summaryId} className="min-w-0 basis-60 grow">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="item-title">
            {ASSESSMENT_TYPE_LABELS[type]}
            {typeDescription && `: ${typeDescription}`}
          </span>
          <span data-tone={OUTCOME_TONES[status]} className="pill">
            {ASSESSMENT_STATUS_LABELS[status]}
          </span>
        </p>
        <p>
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
        <div className="flex flex-wrap items-start gap-x-4">
          <button
            type="button"
            // Keyboard users continue from here when the form closes.
            autoFocus={wasEdited}
            aria-describedby={summaryId}
            onClick={() => setIsEditing(true)}
            className="action"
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
