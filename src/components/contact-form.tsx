"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { saveContact } from "@/lib/contacts/actions";
import {
  MAX_LENGTHS,
  type ContactField,
  type ContactFormValues,
} from "@/lib/contacts/contact-input";
import { Field, FieldNotes, getNoteProps } from "./field";
import { questionButtonClass, questionClass } from "./question-styles";
import { SelectField } from "./select-field";

type ContactFormProps = {
  /** The contact to edit. Without one, the form adds a new contact. */
  contact?: { id: string; values: ContactFormValues };
  companies: { id: string; name: string }[];
};

export function ContactForm({ contact, companies }: ContactFormProps) {
  const [state, formAction, pending] = useActionState(
    saveContact.bind(null, contact?.id ?? null),
    {},
  );
  const values = contact?.values;
  const { matchingContact } = state;

  const form = useRef<HTMLFormElement>(null);
  const warning = useRef<HTMLDivElement>(null);

  // The user pressed Save at the bottom, where the problem can be out of sight.
  useEffect(() => {
    const target = state.error
      ? form.current?.querySelector<HTMLElement>(`[name="${state.error.field}"]`)
      : warning.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [state]);

  function submit(acceptedEmail = "") {
    const formData = new FormData(form.current!);
    formData.set("acceptedEmail", acceptedEmail);
    startTransition(() => formAction(formData));
  }

  const errorFor = (field: ContactField) =>
    state.error?.field === field ? state.error.message : undefined;

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        submit();
      }}
      className="flex max-w-lg flex-col gap-4"
    >
      <Field
        label="Name"
        name="name"
        maxLength={MAX_LENGTHS.name}
        defaultValue={values?.name}
        error={errorFor("name")}
      />
      <SelectField
        label="Company (optional)"
        name="companyId"
        defaultValue={values?.companyId}
        error={errorFor("companyId")}
      >
        <option value="">No company</option>
        {companies.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      <Field
        label="Job title (optional)"
        name="jobTitle"
        required={false}
        maxLength={MAX_LENGTHS.jobTitle}
        defaultValue={values?.jobTitle}
        error={errorFor("jobTitle")}
      />
      <Field
        label="Email (optional)"
        name="email"
        // Not type="email", which refuses some addresses that JAT accepts.
        inputMode="email"
        required={false}
        maxLength={MAX_LENGTHS.email}
        defaultValue={values?.email}
        error={errorFor("email")}
      />
      {matchingContact && (
        <div ref={warning} role="alert" tabIndex={-1} className={questionClass}>
          <p className="[overflow-wrap:anywhere]">
            <strong>Not saved.</strong> Your contact “{matchingContact.name}”
            already has this email. Change the email, or save it anyway.
          </p>
          <button
            // Not a submit button: pressing Enter in a field would use it.
            type="button"
            disabled={pending}
            onClick={() => submit(matchingContact.typedEmail)}
            className={questionButtonClass}
          >
            Save anyway
          </button>
        </div>
      )}
      <Field
        label="Phone (optional)"
        name="phone"
        type="tel"
        required={false}
        maxLength={MAX_LENGTHS.phone}
        defaultValue={values?.phone}
        error={errorFor("phone")}
      />
      <Field
        label="LinkedIn (optional)"
        name="linkedinUrl"
        // Not type="url", which refuses addresses without https://.
        inputMode="url"
        required={false}
        maxLength={MAX_LENGTHS.linkedinUrl}
        defaultValue={values?.linkedinUrl}
        error={errorFor("linkedinUrl")}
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
          {...getNoteProps("notes", undefined, errorFor("notes"))}
          className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        />
        <FieldNotes name="notes" error={errorFor("notes")} />
      </div>

      {state.isMissing && (
        <div ref={warning} role="alert" tabIndex={-1} className={questionClass}>
          <p>
            <strong>Not saved.</strong> This contact no longer exists.
          </p>
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
      >
        Save
      </button>
      <Link href="/contacts" className="self-center text-sm underline">
        Cancel
      </Link>
    </form>
  );
}
