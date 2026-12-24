import { FieldNotes, getNoteProps } from "./field";

type SelectFieldProps = React.ComponentProps<"select"> & {
  label: string;
  name: string;
  error?: string;
};

/** A labelled list of choices. Pass the options as children. */
export function SelectField({
  label,
  name,
  error,
  ...select
}: SelectFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={name}
        name={name}
        {...getNoteProps(name, undefined, error)}
        className="w-full rounded-md border border-zinc-400 bg-background px-3 py-2 dark:border-zinc-600"
        {...select}
      />
      <FieldNotes name={name} error={error} />
    </div>
  );
}
