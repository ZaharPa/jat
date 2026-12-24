"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { findMatchingCompany } from "@/lib/companies/companies";
import { isSameName } from "@/lib/companies/company-input";
import { getText } from "@/lib/validation/form-data";
import {
  APPLICATION_FIELDS,
  parseApplication,
  parseApplicationDetails,
  type ApplicationFormValues,
  type FieldError,
} from "./application-input";
import { createApplication, updateApplication } from "./applications";
import { isSubmittedStatus } from "./options";

/** Why nothing was saved. Empty before the first attempt. */
export type ApplicationFormState = {
  error?: FieldError;
  /** The application to change is gone. */
  isMissing?: boolean;
  /** The new company's name matches this company's. */
  matchingCompany?: { id: string; name: string; typedName: string };
  /** The application was sent, but the form has no date for it. */
  asksForDate?: boolean;
};

const MISSING_COMPANY: FieldError = {
  field: "companyId",
  message: "This company no longer exists. Choose another one.",
};

/**
 * Creates an application, or changes the one with `id`. Bind `id` in the form.
 *
 * The form can answer two questions in advance: `acceptedName` is a new company's
 * name the user has been warned about, and `withoutDate` means the user chose to
 * leave the date out. Only a new application asks about the date: editing does
 * not change the status, and the user can clear a date on purpose.
 */
export async function saveApplication(
  id: string | null,
  _previous: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const user = await requireUser();

  const values = Object.fromEntries(
    APPLICATION_FIELDS.map((field) => [field, getText(formData, field)]),
  ) as ApplicationFormValues;
  const { input: details, error } = parseApplicationDetails(values);
  if (!details) return { error };

  if ("newName" in details.company) {
    const { newName } = details.company;
    if (!isSameName(getText(formData, "acceptedName"), newName)) {
      const match = await findMatchingCompany(user.id, newName);
      if (match) {
        return {
          matchingCompany: { id: match.id, name: match.name, typedName: newName },
        };
      }
    }
  }

  if (id !== null) {
    const result = await updateApplication(user.id, id, details);
    if (result === "not-found") return { isMissing: true };
    if (result === "no-company") return { error: MISSING_COMPANY };

    revalidatePath("/applications", "layout");
    revalidatePath("/companies");
    redirect(`/applications/${id}`);
  }

  const { input, error: statusError } = parseApplication(values);
  if (!input) return { error: statusError };

  if (
    isSubmittedStatus(input.status) &&
    !input.appliedOn &&
    getText(formData, "withoutDate") !== "yes"
  ) {
    return { asksForDate: true };
  }

  if (!(await createApplication(user.id, input))) {
    return { error: MISSING_COMPANY };
  }

  revalidatePath("/applications");
  revalidatePath("/companies");
  redirect("/applications");
}
