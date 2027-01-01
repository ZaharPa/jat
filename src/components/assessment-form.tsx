"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  saveAssessment,
  type AssessmentFormState,
  type AssessmentTarget,
} from "@/lib/assessments/actions";
import {
  MAX_DESCRIPTION_LENGTH,
  toFormValues,
  type AssessmentField,
  type AssessmentInput,
} from "@/lib/assessments/assessment-input";
import {
  ASSESSMENT_STATUS_LABELS,
  ASSESSMENT_TYPE_LABELS,
} from "@/lib/assessments/options";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { Field } from "./field";
import { Options } from "./options";
import { SelectField } from "./select-field";

type AddAssessmentProps = {
  applicationId: string;
  /** The user's setting. Without one, the browser's timezone is used. */
  timezone: string | null | undefined;
};

/** A button that opens a form for adding an assessment. */
export function AddAssessment({ applicationId, timezone }: AddAssessmentProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [message, setMessage] = useState("");

  if (isOpen) {
    return (
      <div data-tone="blue" className="slab w-full p-4 sm:p-5">
        <AssessmentForm
          target={{ applicationId }}
          timezone={timezone}
          onClose={(saved) => {
            setMessage(saved ? "Assessment added." : "");
            setWasOpen(true);
            setIsOpen(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        // Keyboard users continue from here when the form closes.
        autoFocus={wasOpen}
        onClick={() => setIsOpen(true)}
        className="btn"
      >
        Add an assessment
      </button>
      <p role="status" className="text-sm empty:hidden">
        {message}
      </p>
    </div>
  );
}

type AssessmentFormProps = {
  target: AssessmentTarget;
  /** The current details of an assessment to change. */
  assessment?: AssessmentInput;
  timezone: string | null | undefined;
  onClose: (saved: boolean) => void;
};

export function AssessmentForm({
  target,
  assessment,
  timezone,
  onClose,
}: AssessmentFormProps) {
  const [state, formAction, pending] = useActionState(
    async (_previous: AssessmentFormState, formData: FormData) => {
      const next = await saveAssessment(target, formData);
      if (next.saved) onClose(true);
      return next;
    },
    {},
  );
  const browserTimezone = useBrowserTimezone();
  // Kept while the form is open, so that the typed time keeps its meaning.
  const [shownTimezone] = useState(timezone || browserTimezone || "UTC");
  const [values] = useState(() => toFormValues(assessment, shownTimezone));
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

  const errorFor = (field: AssessmentField) =>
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
          <Options labels={ASSESSMENT_TYPE_LABELS} />
        </SelectField>
        {type === "OTHER" && (
          <Field
            label="Description (optional)"
            id={`${id}typeDescription`}
            name="typeDescription"
            required={false}
            maxLength={MAX_DESCRIPTION_LENGTH}
            hint="What kind of assessment it is, such as a language test"
            // Kept in state, so choosing another type and Other again keeps it.
            value={typeDescription}
            onChange={(event) => setTypeDescription(event.target.value)}
            error={errorFor("typeDescription")}
          />
        )}
        <Field
          label="Deadline (optional)"
          id={`${id}deadline`}
          name="deadline"
          type="datetime-local"
          required={false}
          hint={`Timezone: ${shownTimezone.replaceAll("_", " ")}`}
          defaultValue={values.deadline}
          error={errorFor("deadline")}
        />
        <SelectField
          // The application's own status is on the same page.
          label="Assessment status"
          id={`${id}status`}
          name="status"
          defaultValue={values.status}
          error={errorFor("status")}
        >
          <Options labels={ASSESSMENT_STATUS_LABELS} />
        </SelectField>
      </div>
      <p role="alert" className="text-sm font-medium text-error empty:hidden">
        {state.error && !state.error.field && state.error.message}
      </p>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">
          Save assessment
        </button>
        <button type="button" onClick={() => onClose(false)} className="btn">
          Cancel
        </button>
      </div>
    </form>
  );
}
