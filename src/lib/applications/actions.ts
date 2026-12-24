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
  type ApplicationFormValues,
  type FieldError,
} from "./application-input";
import { createApplication } from "./applications";
import { isSubmittedStatus } from "./options";

/** Why nothing was saved. Empty before the first attempt. */
export type ApplicationFormState = {
  error?: FieldError;
  /** The new company's name matches this company's. */
  matchingCompany?: { id: string; name: string; typedName: string };
  /** The application was sent, but the form has no date for it. */
  asksForDate?: boolean;
};

/**
 * Creates an application. The form can answer the two questions in advance:
 * `acceptedName` is a new company's name the user has been warned about, and
 * `withoutDate` means the user chose to leave the date out.
 */
export async function addApplication(
  _previous: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const user = await requireUser();

  const values = Object.fromEntries(
    APPLICATION_FIELDS.map((field) => [field, getText(formData, field)]),
  ) as ApplicationFormValues;
  const { input, error } = parseApplication(values);
  if (!input) return { error };

  if ("newName" in input.company) {
    const { newName } = input.company;
    if (!isSameName(getText(formData, "acceptedName"), newName)) {
      const match = await findMatchingCompany(user.id, newName);
      if (match) {
        return {
          matchingCompany: { id: match.id, name: match.name, typedName: newName },
        };
      }
    }
  }

  if (
    isSubmittedStatus(input.status) &&
    !input.appliedOn &&
    getText(formData, "withoutDate") !== "yes"
  ) {
    return { asksForDate: true };
  }

  if (!(await createApplication(user.id, input))) {
    return {
      error: {
        field: "companyId",
        message: "This company no longer exists. Choose another one.",
      },
    };
  }

  revalidatePath("/applications");
  revalidatePath("/companies");
  redirect("/applications");
}
