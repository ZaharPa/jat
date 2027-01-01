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
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select
        id={id}
        name={name}
        {...getNoteProps(id, hint, error)}
        className="input"
        {...select}
      />
      <FieldNotes name={id} hint={hint} error={error} />
    </div>
  );
}
