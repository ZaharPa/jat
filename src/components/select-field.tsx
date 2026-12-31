import { FieldNotes, getNoteProps } from "./field";

type SelectFieldProps = React.ComponentProps<"select"> & {
  label: string;
  name: string;
  /** Only needed when the page can have two fields with this name. */
  id?: string;
  hint?: React.ReactNode;
  error?: string;
};

/** A labelled list of choices. Pass the options as children. */
export function SelectField({
  label,
  name,
  id = name,
  hint,
  error,
  ...select
}: SelectFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        name={name}
        {...getNoteProps(id, hint, error)}
        className="w-full rounded-md border border-zinc-400 bg-background px-3 py-2 dark:border-zinc-600"
        {...select}
      />
      <FieldNotes name={id} hint={hint} error={error} />
    </div>
  );
}
