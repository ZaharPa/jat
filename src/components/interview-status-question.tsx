"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
} from "react";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import {
  saveStatus,
  type StatusFormState,
} from "@/lib/applications/status-actions";
import { ApplicationDateQuestion } from "./application-date-question";
import { questionButtonClass, questionClass } from "./question-styles";

type InterviewStatusQuestionProps = {
  applicationId: string;
  status: ApplicationStatus;
  /** Gets a message if the status was changed. */
  onClose: (message: string) => void;
};

/** Offers to change the status to Interview after an interview was added. */
export function InterviewStatusQuestion({
  applicationId,
  status,
  onClose,
}: InterviewStatusQuestionProps) {
  const [state, formAction, pending] = useActionState(
    async (previous: StatusFormState, formData: FormData) => {
      const next = await saveStatus(applicationId, previous, formData);
      if (next.message) onClose(next.message);
      return next;
    },
    {},
  );
  // The status form on the same page can ask for the date too.
  const dateId = useId();
  const form = useRef<HTMLFormElement>(null);
  const question = useRef<HTMLDivElement>(null);

  useEffect(() => {
    question.current?.focus({ preventScroll: true });
    question.current?.scrollIntoView({ block: "center" });
  }, [state]);

  function submit(withoutDate: boolean) {
    const formData = new FormData(form.current!);
    if (withoutDate) formData.set("withoutDate", "yes");
    startTransition(() => formAction(formData));
  }

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        submit(false);
      }}
    >
      <input type="hidden" name="status" value="INTERVIEW" />
      {state.asksForDate ? (
        <ApplicationDateQuestion
          ref={question}
          fieldId={dateId}
          suggestedDate={state.asksForDate.suggestedDate}
          error={state.error}
          pending={pending}
          onSkip={() => submit(true)}
        />
      ) : (
        <div
          ref={question}
          role="alert"
          tabIndex={-1}
          data-tone="yellow"
          className={questionClass}
        >
          <p>
            {state.error ??
              `The application’s status is still ${STATUS_LABELS[status]}. Change it to ${STATUS_LABELS.INTERVIEW}?`}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className={questionButtonClass}
            >
              Change to {STATUS_LABELS.INTERVIEW}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => onClose("")}
              className={questionButtonClass}
            >
              Keep {STATUS_LABELS[status]}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
