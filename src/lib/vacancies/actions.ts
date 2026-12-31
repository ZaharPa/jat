"use server";

import { requireUser } from "@/lib/auth/session";
import { getText } from "@/lib/validation/form-data";
import { readVacancy, type VacancyResult } from "./vacancies";

/** Finds values for the application form in the pasted `vacancy`. */
export async function suggestFromVacancy(
  formData: FormData,
): Promise<VacancyResult> {
  const user = await requireUser();
  return readVacancy(user.id, getText(formData, "vacancy"));
}
