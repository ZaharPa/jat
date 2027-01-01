type FormEndProps = {
  state: { error?: string; message?: string };
  pending: boolean;
  submitLabel: string;
  /** Another way to leave the form, beside the button. */
  children?: React.ReactNode;
};

/** The result of the last attempt and the submit button. */
export function FormEnd({
  state,
  pending,
  submitLabel,
  children,
}: FormEndProps) {
  return (
    <>
      <p role="alert" className="text-sm font-medium text-error empty:hidden">
        {state.error}
      </p>
      <p role="status" className="font-medium break-words empty:hidden">
        {state.message}
      </p>

      <div className="flex flex-wrap gap-4">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {submitLabel}
        </button>
        {children}
      </div>
    </>
  );
}
