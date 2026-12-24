"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveCompany } from "@/lib/companies/actions";
import {
  MAX_LENGTHS,
  type CompanyFormValues,
} from "@/lib/companies/company-input";
import { Field } from "./field";
import { FormEnd } from "./form-end";

type CompanyFormProps = {
  /** The company to edit. Without one, the form adds a new company. */
  company?: CompanyFormValues & { id: string };
};

export function CompanyForm({ company }: CompanyFormProps) {
  const [state, formAction, pending] = useActionState(
    saveCompany.bind(null, company?.id ?? null),
    {},
  );
  const values = state.values ?? company;
  const { matchingName } = state;

  return (
    <form action={formAction} className="flex max-w-lg flex-col gap-4">
      <Field
        label="Name"
        name="name"
        maxLength={MAX_LENGTHS.name}
        defaultValue={values?.name}
      />
      <Field
        label="Website (optional)"
        name="website"
        // Not type="url", which refuses addresses without https://.
        inputMode="url"
        required={false}
        maxLength={MAX_LENGTHS.website}
        defaultValue={values?.website}
      />
      <Field
        label="Location (optional)"
        name="location"
        required={false}
        maxLength={MAX_LENGTHS.location}
        defaultValue={values?.location}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium">
          Notes (optional)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={5}
          maxLength={MAX_LENGTHS.notes}
          defaultValue={values?.notes}
          className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        />
      </div>

      {matchingName !== undefined && (
        <>
          <input type="hidden" name="acceptedName" value={values?.name} />
          <p
            role="alert"
            className="rounded-md border border-amber-600 bg-amber-50 px-3 py-2 text-sm break-words text-amber-950 dark:bg-amber-950 dark:text-amber-100"
          >
            You already have a company named “{matchingName}”. Nothing is saved
            yet. Change the name, or save it anyway.
          </p>
        </>
      )}
      <FormEnd
        state={state}
        pending={pending}
        submitLabel={matchingName === undefined ? "Save" : "Save anyway"}
      />
      <Link href="/companies" className="self-center text-sm underline">
        Cancel
      </Link>
    </form>
  );
}
