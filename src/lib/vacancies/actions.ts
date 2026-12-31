"use server";

import { requireUser } from "@/lib/auth/session";
import { getText } from "@/lib/validation/form-data";
import { readVacancy, type VacancyResult } from "./vacancies";

/** Finds values for the application form in a vacancy's `text`, or at its `link`. */
export async function suggestFromVacancy(
  formData: FormData,
): Promise<VacancyResult> {
  const user = await requireUser();
  return readVacancy(user.id, {
    text: getText(formData, "text"),
    link: getText(formData, "link"),
  });
}
