"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { saveCompany } from "@/lib/companies/actions";
import {
  MAX_LENGTHS,
  type CompanyFormValues,
} from "@/lib/companies/company-input";
import { Field } from "./field";
import { FormEnd } from "./form-end";
import { questionButtonClass, questionClass } from "./question-styles";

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

  // The user pressed Save at the bottom, where the warning can be out of sight.
  const warning = useRef<HTMLDivElement>(null);
  useEffect(() => {
    warning.current?.focus({ preventScroll: true });
    warning.current?.scrollIntoView({ block: "center" });
  }, [state]);

  function saveAnyway(form: HTMLFormElement) {
    const formData = new FormData(form);
    formData.set("acceptedName", values?.name ?? "");
    startTransition(() => formAction(formData));
  }

  return (
    <form action={formAction} className="flex max-w-2xl flex-col gap-5">
      <Field
        label="Name"
        name="name"
        maxLength={MAX_LENGTHS.name}
        defaultValue={values?.name}
      />
      {matchingName !== undefined && (
        <div
          ref={warning}
          role="alert"
          tabIndex={-1}
          data-tone="yellow"
          className={questionClass}
        >
          <p className="[overflow-wrap:anywhere]">
            <strong>Not saved.</strong> You already have a company named “
            {matchingName}”. Change the name, or save it anyway.
          </p>
          <button
            // Not a submit button: pressing Enter in a field would use it.
            type="button"
            disabled={pending}
            onClick={(event) => saveAnyway(event.currentTarget.form!)}
            className={questionButtonClass}
          >
            Save anyway
          </button>
        </div>
      )}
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
        <label htmlFor="notes" className="label">
          Notes (optional)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={5}
          maxLength={MAX_LENGTHS.notes}
          defaultValue={values?.notes}
          className="input"
        />
      </div>

      <FormEnd state={state} pending={pending} submitLabel="Save">
        <Link href="/companies" className="btn btn-raised">
          Cancel
        </Link>
      </FormEnd>
    </form>
  );
}
