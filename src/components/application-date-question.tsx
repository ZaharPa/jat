import { Field } from "./field";
import { questionButtonClass, questionClass } from "./question-styles";

type ApplicationDateQuestionProps = {
  ref: React.Ref<HTMLDivElement>;
  /** The ID of the date field, if the page can have two. */
  fieldId?: string;
  suggestedDate: string;
  error?: string;
  pending: boolean;
  onSkip: () => void;
};

/**
 * Asks for a missing application date inside a form that changes the status.
 * Its first button submits the form.
 */
export function ApplicationDateQuestion({
  ref,
  fieldId,
  suggestedDate,
  error,
  pending,
  onSkip,
}: ApplicationDateQuestionProps) {
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      data-tone="yellow"
      className={questionClass}
    >
      <p>
        <strong>Not changed yet.</strong> When did you apply? Applications
        without a date are left out of the response rate.
      </p>
      <Field
        label="Application date"
        id={fieldId}
        name="appliedOn"
        type="date"
        defaultValue={suggestedDate}
        error={error}
      />
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className={questionButtonClass}
        >
          Save with date
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onSkip}
          className={questionButtonClass}
        >
          Save without a date
        </button>
      </div>
    </div>
  );
}
