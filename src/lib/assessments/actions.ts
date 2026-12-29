"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { isTimezone } from "@/lib/time/local-time";
import { getText } from "@/lib/validation/form-data";
import {
  ASSESSMENT_FIELDS,
  parseAssessment,
  type AssessmentField,
  type AssessmentFormValues,
} from "./assessment-input";
import {
  createAssessment,
  deleteAssessment,
  updateAssessment,
} from "./assessments";

/** The assessment to change, or the application to add a new one to. */
export type AssessmentTarget =
  | { assessmentId: string }
  | { applicationId: string };

export type AssessmentFormState = {
  error?: { field?: AssessmentField; message: string };
  saved?: boolean;
};

/** Adds an assessment or changes one. */
export async function saveAssessment(
  target: AssessmentTarget,
  formData: FormData,
): Promise<AssessmentFormState> {
  const user = await requireUser();

  // The one the form showed. The user's setting can change while it is open.
  const shown = getText(formData, "timezone");
  const timezone = isTimezone(shown) ? shown : user.timezone || "UTC";
  const values = Object.fromEntries(
    ASSESSMENT_FIELDS.map((field) => [field, getText(formData, field)]),
  ) as AssessmentFormValues;
  const { input, error } = parseAssessment(values, timezone);
  if (!input) return { error };

  const isNew = "applicationId" in target;
  const result = isNew
    ? await createAssessment(user.id, target.applicationId, input)
    : await updateAssessment(user.id, target.assessmentId, input);
  if (result === "archived") {
    return {
      error: {
        message:
          "Not saved. This application is archived. Restore it to change it.",
      },
    };
  }
  if (result === "not-found") {
    return {
      error: {
        message: `Not saved. This ${isNew ? "application" : "assessment"} no longer exists.`,
      },
    };
  }

  revalidatePath("/applications/[id]", "page");
  return { saved: true };
}

/** Deletes an assessment. One that is already gone needs no error. */
export async function removeAssessment(id: string): Promise<{ error?: string }> {
  const user = await requireUser();

  if ((await deleteAssessment(user.id, id)) === "archived") {
    return {
      error:
        "Not deleted. This application is archived. Restore it to change it.",
    };
  }
  revalidatePath("/applications/[id]", "page");
  return {};
}
