"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { getText } from "@/lib/validation/form-data";
import { parseRole } from "./contact-input";
import { linkContact, unlinkContact, updateContactRole } from "./contact-links";

/** The application, and the contact if it is linked already. */
export type LinkTarget = { applicationId: string; contactId?: string };

export type LinkFormState = {
  error?: { field: "contactId" | "role"; message: string };
  isSaved?: boolean;
};

const ARCHIVED = "This application is archived. Restore it to change it.";

/** Links a contact to an application, or changes a linked contact's role. */
export async function saveContactLink(
  { applicationId, contactId }: LinkTarget,
  formData: FormData,
): Promise<LinkFormState> {
  const user = await requireUser();

  const { role, error } = parseRole(getText(formData, "role"));
  if (role === undefined) return { error: { field: "role", message: error } };

  const isNew = contactId === undefined;
  const chosenId = contactId ?? getText(formData, "contactId");
  if (!chosenId) {
    return { error: { field: "contactId", message: "Choose a contact." } };
  }
  const result = isNew
    ? await linkContact(user.id, applicationId, chosenId, role)
    : await updateContactRole(user.id, applicationId, chosenId, role);

  const fail = (reason: string): LinkFormState => ({
    error: {
      // Only the form for a new link has a list of contacts.
      field: isNew ? "contactId" : "role",
      message: `Not saved. ${reason}`,
    },
  });
  if (result === "archived") return fail(ARCHIVED);
  if (result === "not-found") {
    return fail("This application no longer exists.");
  }

  // The page was out of date if the contact is linked already or gone.
  revalidatePath("/applications/[id]", "page");
  if (result === "already-linked") {
    return fail("This contact is already linked to this application.");
  }
  if (result === "no-contact") {
    return fail(
      isNew
        ? "This contact no longer exists."
        : "This contact is no longer linked to this application.",
    );
  }
  return { isSaved: true };
}

/** Removes a contact from an application. No error if it is already removed. */
export async function removeContactLink(
  applicationId: string,
  contactId: string,
): Promise<{ error?: string }> {
  const user = await requireUser();

  const result = await unlinkContact(user.id, applicationId, contactId);
  if (result === "archived") return { error: `Not removed. ${ARCHIVED}` };
  revalidatePath("/applications/[id]", "page");
  return {};
}
