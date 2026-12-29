"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getText } from "@/lib/validation/form-data";
import {
  CONTACT_FIELDS,
  isSameEmail,
  parseContact,
  type ContactFieldError,
  type ContactFormValues,
} from "./contact-input";
import {
  createContact,
  deleteContact,
  findMatchingContact,
  updateContact,
} from "./contacts";

/** Why nothing was saved. Empty before the first attempt. */
export type ContactFormState = {
  error?: ContactFieldError;
  /** The contact being edited was deleted. */
  isMissing?: boolean;
  /** The email matches this contact's. */
  matchingContact?: { name: string; typedEmail: string };
};

/**
 * Creates a contact, or changes the one with `id`. Bind `id` in the form.
 * `acceptedEmail` is an email the user has been warned about and wants to keep.
 */
export async function saveContact(
  id: string | null,
  _previous: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const user = await requireUser();

  const values = Object.fromEntries(
    CONTACT_FIELDS.map((field) => [field, getText(formData, field)]),
  ) as ContactFormValues;
  const { input, error } = parseContact(values);
  if (!input) return { error };

  const { email } = input;
  if (email && !isSameEmail(getText(formData, "acceptedEmail"), email)) {
    const match = await findMatchingContact(user.id, email, id ?? undefined);
    if (match) {
      return { matchingContact: { name: match.name, typedEmail: email } };
    }
  }

  const result =
    id === null
      ? await createContact(user.id, input)
      : await updateContact(user.id, id, input);
  if (result === "not-found") return { isMissing: true };
  if (result === "no-company") {
    return {
      error: {
        field: "companyId",
        message: "This company no longer exists. Choose another one.",
      },
    };
  }

  revalidateContacts();
  redirect("/contacts");
}

/** Deletes a contact and its links. One that is already gone needs no error. */
export async function removeContact(id: string): Promise<{ error?: string }> {
  const user = await requireUser();

  await deleteContact(user.id, id);
  revalidateContacts();
  redirect("/contacts");
}

/** Contacts also show on applications, and block deleting their company. */
function revalidateContacts() {
  revalidatePath("/contacts", "layout");
  revalidatePath("/applications", "layout");
  revalidatePath("/companies", "layout");
}
