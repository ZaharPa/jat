type FormEndProps = {
  state: { error?: string; message?: string };
  pending: boolean;
  submitLabel: string;
};

/** The result of the last attempt and the submit button. */
export function FormEnd({ state, pending, submitLabel }: FormEndProps) {
  return (
    <>
      <p role="alert" className="text-sm text-red-700 empty:hidden dark:text-red-400">
        {state.error}
      </p>
      <p role="status" className="text-sm break-words empty:hidden">
        {state.message}
      </p>

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        {submitLabel}
      </button>
    </>
  );
}
