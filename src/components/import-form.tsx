"use client";

import { useActionState } from "react";
import { importData, type ImportFormState } from "@/lib/import/actions";
import { FILE_SIZE_MESSAGE, MAX_FILE_SIZE } from "@/lib/import/file-size";
import { Field } from "./field";
import { FormEnd } from "./form-end";

/** Checks the size here too, because the server refuses to receive a larger file. */
async function submit(
  _previous: ImportFormState,
  formData: FormData,
): Promise<ImportFormState> {
  const file = formData.get("file");
  if (file instanceof File && file.size > MAX_FILE_SIZE) {
    return { error: FILE_SIZE_MESSAGE };
  }
  return importData(formData);
}

export function ImportForm() {
  const [state, formAction, pending] = useActionState(submit, {});

  return (
    <form action={formAction} className="flex w-full max-w-sm flex-col gap-4">
      <Field
        label="JAT data file"
        name="file"
        type="file"
        accept=".json,application/json"
      />
      <FormEnd
        state={state}
        pending={pending}
        submitLabel={pending ? "Loading…" : "Load data"}
      />
    </form>
  );
}
