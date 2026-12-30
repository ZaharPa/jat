/** Put these on an input to link it to its FieldNotes. */
export function getNoteProps(name: string, hint?: React.ReactNode, error?: string) {
  const ids = [hint && `${name}-hint`, error && `${name}-error`];
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": ids.filter(Boolean).join(" ") || undefined,
  };
}

type FieldNotesProps = {
  name: string;
  hint?: React.ReactNode;
  error?: string;
};

/** The hint and the error below an input. */
export function FieldNotes({ name, hint, error }: FieldNotesProps) {
  return (
    <>
      {hint && (
        <p
          id={`${name}-hint`}
          className="text-sm text-zinc-600 dark:text-zinc-400"
        >
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${name}-error`}
          role="alert"
          className="text-sm text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </>
  );
}

type FieldProps = React.ComponentProps<"input"> & {
  label: string;
  name: string;
  /** Only needed when the page can have two fields with this name. */
  id?: string;
  hint?: React.ReactNode;
  error?: string;
};

/** A labelled text input. Required unless told otherwise. */
export function Field({
  label,
  name,
  id = name,
  hint,
  error,
  ...input
}: FieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        required
        {...getNoteProps(id, hint, error)}
        className="min-w-0 rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        {...input}
      />
      <FieldNotes name={id} hint={hint} error={error} />
    </div>
  );
}
