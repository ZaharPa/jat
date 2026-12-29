"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getText } from "@/lib/validation/form-data";
import {
  createCompany,
  deleteCompany,
  findMatchingCompany,
  updateCompany,
} from "./companies";
import {
  isSameName,
  parseCompany,
  type CompanyFormValues,
} from "./company-input";

export type CompanyFormState = {
  error?: string;
  /** Set when nothing was saved because the name matches this company's. */
  matchingName?: string;
  /** What was typed, to fill the form in again. */
  values?: CompanyFormValues;
};

/** Creates a company, or changes the one with `id`. Bind `id` in the form. */
export async function saveCompany(
  id: string | null,
  _previous: CompanyFormState,
  formData: FormData,
): Promise<CompanyFormState> {
  const user = await requireUser();

  const values = {
    name: getText(formData, "name"),
    website: getText(formData, "website"),
    location: getText(formData, "location"),
    notes: getText(formData, "notes"),
  };
  const { input, error } = parseCompany(values);
  if (!input) return { error, values };

  // The name the user has already been warned about. Another name warns again.
  const acceptedName = getText(formData, "acceptedName");
  if (!isSameName(acceptedName, input.name)) {
    const match = await findMatchingCompany(user.id, input.name, id ?? undefined);
    if (match) return { matchingName: match.name, values };
  }

  if (id === null) {
    await createCompany(user.id, input);
  } else if (!(await updateCompany(user.id, id, input))) {
    return { error: "This company no longer exists.", values };
  }

  revalidatePath("/companies");
  redirect("/companies");
}

/** Deletes a company. One that is already gone needs no error. */
export async function removeCompany(id: string): Promise<{ error?: string }> {
  const user = await requireUser();

  if ((await deleteCompany(user.id, id)) === "in-use") {
    return { error: "Not deleted. This company has applications or contacts." };
  }

  revalidatePath("/companies");
  redirect("/companies");
}
