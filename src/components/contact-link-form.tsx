"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { MAX_ROLE_LENGTH } from "@/lib/contacts/contact-input";
import {
  saveContactLink,
  type LinkFormState,
  type LinkTarget,
} from "@/lib/contacts/link-actions";
import { Field } from "./field";
import { SelectField } from "./select-field";

const buttonClass =
  "rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium disabled:opacity-60 dark:border-zinc-600";

type ContactOption = { id: string; label: string };

type LinkContactProps = {
  applicationId: string;
  /** The user's contacts that are not linked to the application yet. */
  options: ContactOption[];
  /** Whether the user has any contacts, linked or not. */
  hasContacts: boolean;
};

/** A button that opens a form for linking a contact to an application. */
export function LinkContact({
  applicationId,
  options,
  hasContacts,
}: LinkContactProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [message, setMessage] = useState("");

  if (isOpen) {
    return (
      <ContactLinkForm
        target={{ applicationId }}
        options={options}
        onClose={(isSaved) => {
          setMessage(isSaved ? "Contact linked." : "");
          setWasOpen(true);
          setIsOpen(false);
        }}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {options.length > 0 && (
        <button
          type="button"
          // Keyboard users continue from here when the form closes.
          autoFocus={wasOpen}
          onClick={() => setIsOpen(true)}
          className={buttonClass}
        >
          Link a contact
        </button>
      )}
      <p role="status" className="text-sm empty:hidden">
        {message}
      </p>
      {options.length === 0 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {hasContacts
            ? "All your contacts are linked."
            : "You have no contacts to link yet."}{" "}
          <Link href="/contacts/new" className="underline">
            Add a new contact
          </Link>
        </p>
      )}
    </div>
  );
}

type ContactLinkFormProps = {
  target: LinkTarget;
  /** The contacts to choose from, for a new link. */
  options?: ContactOption[];
  /** The current role of a linked contact. */
  role?: string;
  onClose: (isSaved: boolean) => void;
};

export function ContactLinkForm({
  target,
  options,
  role,
  onClose,
}: ContactLinkFormProps) {
  const [state, formAction, pending] = useActionState(
    async (_previous: LinkFormState, formData: FormData) => {
      const next = await saveContactLink(target, formData);
      if (next.isSaved) onClose(true);
      return next;
    },
    {},
  );
  // Several of these forms can be open at once.
  const id = useId();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.scrollIntoView({ block: "nearest" });
  }, [state]);

  const errorFor = (field: "contactId" | "role") =>
    state.error?.field === field ? state.error.message : undefined;

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex w-full max-w-lg flex-col gap-3"
    >
      {options && (
        <SelectField
          label="Contact"
          id={`${id}contactId`}
          name="contactId"
          required
          autoFocus
          error={errorFor("contactId")}
        >
          <option value="">Choose a contact</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </SelectField>
      )}
      <Field
        label="Role in this application (optional)"
        id={`${id}role`}
        name="role"
        required={false}
        autoFocus={!options}
        maxLength={MAX_ROLE_LENGTH}
        hint="For example, recruiter or hiring manager"
        defaultValue={role}
        error={errorFor("role")}
      />
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={buttonClass}>
          {options ? "Link contact" : "Save role"}
        </button>
        <button
          type="button"
          onClick={() => onClose(false)}
          className={buttonClass}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
