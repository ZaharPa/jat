"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type {
  ApplicationStatus,
  InterviewOutcome,
} from "@/generated/prisma/enums";
import {
  saveInterview,
  type InterviewFormState,
  type InterviewTarget,
} from "@/lib/interviews/actions";
import {
  MAX_LENGTHS,
  toFormValues,
  type InterviewField,
  type InterviewInput,
} from "@/lib/interviews/interview-input";
import {
  INTERVIEW_TYPE_LABELS,
  OUTCOME_LABELS,
  suggestsInterviewStatus,
} from "@/lib/interviews/options";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { Field } from "./field";
import { InterviewStatusQuestion } from "./interview-status-question";
import { Options } from "./options";
import { SelectField } from "./select-field";

type AddInterviewProps = {
  applicationId: string;
  status: ApplicationStatus;
  /** The user's setting. Without one, the browser's timezone is used. */
  timezone: string | null | undefined;
};

/**
 * A button that opens a form for adding an interview. Afterwards, it can offer
 * to change the application's status.
 */
export function AddInterview({
  applicationId,
  status,
  timezone,
}: AddInterviewProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [addedOutcome, setAddedOutcome] = useState<InterviewOutcome>();
  const button = useRef<HTMLButtonElement>(null);

  if (isOpen) {
    return (
      <div data-tone="yellow" className="slab w-full p-4 sm:p-5">
        <InterviewForm
          target={{ applicationId }}
          timezone={timezone}
          onClose={(savedOutcome) => {
            setMessage(savedOutcome ? "Interview added." : "");
            setAddedOutcome(savedOutcome);
            setWasOpen(true);
            setIsOpen(false);
          }}
        />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          ref={button}
          type="button"
          // Keyboard users continue from here when the form closes.
          autoFocus={wasOpen}
          onClick={() => setIsOpen(true)}
          className="btn"
        >
          Add an interview
        </button>
        <p role="status" className="text-sm empty:hidden">
          {message}
        </p>
      </div>
      {addedOutcome && suggestsInterviewStatus(status, addedOutcome) && (
        <div className="w-full">
          <InterviewStatusQuestion
            applicationId={applicationId}
            status={status}
            onClose={(newMessage) => {
              setMessage(newMessage);
              setAddedOutcome(undefined);
              button.current?.focus();
            }}
          />
        </div>
      )}
    </>
  );
}

type InterviewFormProps = {
  target: InterviewTarget;
  /** The current details of an interview to change. */
  interview?: InterviewInput;
  timezone: string | null | undefined;
  /** Gets the interview's outcome if it was saved. */
  onClose: (savedOutcome?: InterviewOutcome) => void;
};

export function InterviewForm({
  target,
  interview,
  timezone,
  onClose,
}: InterviewFormProps) {
  const [state, formAction, pending] = useActionState(
    async (_previous: InterviewFormState, formData: FormData) => {
      const next = await saveInterview(target, formData);
      if (next.savedOutcome) onClose(next.savedOutcome);
      return next;
    },
    {},
  );
  const browserTimezone = useBrowserTimezone();
  // Kept while the form is open, so that the typed time keeps its meaning.
  const [shownTimezone] = useState(timezone || browserTimezone || "UTC");
  const [values] = useState(() => toFormValues(interview, shownTimezone));
  const [type, setType] = useState(values.type);
  const [typeDescription, setTypeDescription] = useState(
    values.typeDescription,
  );
  // Several of these forms can be open at once.
  const id = useId();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.scrollIntoView({ block: "nearest" });
  }, []);

  // The user pressed Save at the bottom, where the problem can be out of sight.
  useEffect(() => {
    if (!state.error?.field) return;
    const target = form.current?.querySelector<HTMLElement>(
      `[name="${state.error.field}"]`,
    );
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [state]);

  const errorFor = (field: InterviewField) =>
    state.error?.field === field ? state.error.message : undefined;

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex w-full flex-col gap-4"
    >
      <input type="hidden" name="timezone" value={shownTimezone} />
      <div className="fields">
        <SelectField
          label="Type"
          id={`${id}type`}
          name="type"
          required
          autoFocus
          value={type}
          onChange={(event) => setType(event.target.value)}
          error={errorFor("type")}
        >
          <option value="">Choose a type</option>
          <Options labels={INTERVIEW_TYPE_LABELS} />
        </SelectField>
        {type === "OTHER" && (
          <Field
            label="Description (optional)"
            id={`${id}typeDescription`}
            name="typeDescription"
            required={false}
            maxLength={MAX_LENGTHS.typeDescription}
            hint="What kind of interview it is, such as system design"
            // Kept in state, so choosing another type and Other again keeps it.
            value={typeDescription}
            onChange={(event) => setTypeDescription(event.target.value)}
            error={errorFor("typeDescription")}
          />
        )}
        <Field
          label="Date and time"
          id={`${id}scheduledAt`}
          name="scheduledAt"
          type="datetime-local"
          hint={`Timezone: ${shownTimezone.replaceAll("_", " ")}`}
          defaultValue={values.scheduledAt}
          error={errorFor("scheduledAt")}
        />
        <Field
          label="Duration in minutes (optional)"
          id={`${id}durationMinutes`}
          name="durationMinutes"
          // Not type="number", which submits nothing for text that is no number.
          inputMode="numeric"
          required={false}
          defaultValue={values.durationMinutes}
          error={errorFor("durationMinutes")}
        />
        <Field
          label="Location (optional)"
          id={`${id}location`}
          name="location"
          required={false}
          maxLength={MAX_LENGTHS.location}
          hint="An address or a meeting link"
          defaultValue={values.location}
          error={errorFor("location")}
        />
        <SelectField
          label="Outcome"
          id={`${id}outcome`}
          name="outcome"
          defaultValue={values.outcome}
          error={errorFor("outcome")}
        >
          <Options labels={OUTCOME_LABELS} />
        </SelectField>
      </div>
      <p role="alert" className="text-sm font-medium text-error empty:hidden">
        {state.error && !state.error.field && state.error.message}
      </p>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">
          Save interview
        </button>
        <button type="button" onClick={() => onClose()} className="btn">
          Cancel
        </button>
      </div>
    </form>
  );
}
