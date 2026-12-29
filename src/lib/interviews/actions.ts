"use server";

import { revalidatePath } from "next/cache";
import type { InterviewOutcome } from "@/generated/prisma/enums";
import { requireUser } from "@/lib/auth/session";
import { isTimezone } from "@/lib/time/local-time";
import { getText } from "@/lib/validation/form-data";
import {
  INTERVIEW_FIELDS,
  parseInterview,
  type InterviewField,
  type InterviewFormValues,
} from "./interview-input";
import {
  createInterview,
  deleteInterview,
  updateInterview,
} from "./interviews";

/** The interview to change, or the application to add a new one to. */
export type InterviewTarget = { interviewId: string } | { applicationId: string };

export type InterviewFormState = {
  error?: { field?: InterviewField; message: string };
  /** The outcome of the interview, once it is saved. */
  savedOutcome?: InterviewOutcome;
};

/** Adds an interview or changes one. */
export async function saveInterview(
  target: InterviewTarget,
  formData: FormData,
): Promise<InterviewFormState> {
  const user = await requireUser();

  // The one the form showed. The user's setting can change while it is open.
  const shown = getText(formData, "timezone");
  const timezone = isTimezone(shown) ? shown : user.timezone || "UTC";
  const values = Object.fromEntries(
    INTERVIEW_FIELDS.map((field) => [field, getText(formData, field)]),
  ) as InterviewFormValues;
  const { input, error } = parseInterview(values, timezone);
  if (!input) return { error };

  const isNew = "applicationId" in target;
  const result = isNew
    ? await createInterview(user.id, target.applicationId, input)
    : await updateInterview(user.id, target.interviewId, input);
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
        message: `Not saved. This ${isNew ? "application" : "interview"} no longer exists.`,
      },
    };
  }

  revalidatePath("/applications/[id]", "page");
  return { savedOutcome: input.outcome };
}

/** Deletes an interview. One that is already gone needs no error. */
export async function removeInterview(id: string): Promise<{ error?: string }> {
  const user = await requireUser();

  if ((await deleteInterview(user.id, id)) === "archived") {
    return {
      error:
        "Not deleted. This application is archived. Restore it to change it.",
    };
  }
  revalidatePath("/applications/[id]", "page");
  return {};
}
