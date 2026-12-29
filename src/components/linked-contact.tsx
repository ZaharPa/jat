"use client";

import Link from "next/link";
import { useState } from "react";
import { removeContactLink } from "@/lib/contacts/link-actions";
import { ConfirmDelete } from "./confirm-delete";
import { ContactLinkForm } from "./contact-link-form";

type LinkedContactProps = {
  applicationId: string;
  contact: {
    id: string;
    name: string;
    jobTitle: string | null;
    email: string | null;
    phone: string | null;
    linkedinUrl: string | null;
    company: { name: string } | null;
    role: string | null;
  };
  /** Leaves out the controls for changing the link. */
  readOnly: boolean;
};

/** A contact in an application's list, with its role there. */
export function LinkedContact({
  applicationId,
  contact,
  readOnly,
}: LinkedContactProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [wasEdited, setWasEdited] = useState(false);
  const { id, name, role, email, phone, linkedinUrl } = contact;
  const nameId = `contact-${id}`;
  const work = [contact.jobTitle, contact.company?.name].filter(Boolean);

  return (
    <li className="flex flex-col gap-2 py-3 [overflow-wrap:anywhere]">
      <div>
        <Link
          id={nameId}
          href={`/contacts/${id}/edit`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {name}
        </Link>
        {role && !isEditing && <span> · {role}</span>}
      </div>
      {(work.length > 0 || email || phone || linkedinUrl) && (
        <p className="flex flex-wrap gap-x-4 text-sm text-zinc-600 dark:text-zinc-400">
          {work.length > 0 && <span>{work.join(", ")}</span>}
          {email && <EmailLink email={email} />}
          {phone && <span>{phone}</span>}
          {linkedinUrl && (
            <a
              href={linkedinUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              LinkedIn
            </a>
          )}
        </p>
      )}
      {!readOnly &&
        (isEditing ? (
          <ContactLinkForm
            target={{ applicationId, contactId: id }}
            role={role ?? ""}
            onClose={() => {
              setWasEdited(true);
              setIsEditing(false);
            }}
          />
        ) : (
          <div className="flex flex-wrap items-start gap-3">
            <button
              type="button"
              // Keyboard users continue from here when the form closes.
              autoFocus={wasEdited}
              aria-describedby={nameId}
              onClick={() => setIsEditing(true)}
              className="rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium dark:border-zinc-600"
            >
              {role ? "Edit role" : "Add role"}
            </button>
            <ConfirmDelete
              label="Remove contact"
              confirmLabel="Remove"
              question={`Remove “${name}” from this application? The contact stays in your contacts.`}
              action={removeContactLink.bind(null, applicationId, id)}
              describedBy={nameId}
            />
          </div>
        ))}
    </li>
  );
}

export function EmailLink({ email }: { email: string }) {
  return (
    // Encoded, so that no part of an address can add to the message.
    <a href={`mailto:${encodeURIComponent(email)}`} className="underline">
      {email}
    </a>
  );
}
