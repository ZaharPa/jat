type FieldProps = React.ComponentProps<"input"> & {
  label: string;
  name: string;
  hint?: string;
};

/** A labelled text input. Required unless told otherwise. */
export function Field({ label, name, hint, ...input }: FieldProps) {
  const hintId = hint ? `${name}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        required
        aria-describedby={hintId}
        className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        {...input}
      />
      {hint && (
        <p id={hintId} className="text-sm text-zinc-600 dark:text-zinc-400">
          {hint}
        </p>
      )}
    </div>
  );
}
