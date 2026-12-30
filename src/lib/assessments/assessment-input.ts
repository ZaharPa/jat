import type { AssessmentStatus, AssessmentType } from "@/generated/prisma/enums";
import { readOption } from "@/lib/applications/application-input";
import { getLocalDateTime, parseLocalDateTime } from "@/lib/time/local-time";
import { ASSESSMENT_STATUS_LABELS, ASSESSMENT_TYPE_LABELS } from "./options";

export type AssessmentInput = {
  type: AssessmentType;
  /** Only for the type OTHER. */
  typeDescription: string | null;
  deadline: Date | null;
  status: AssessmentStatus;
};

/** The names of the form's fields. */
export const ASSESSMENT_FIELDS = [
  "type",
  "typeDescription",
  "deadline",
  "status",
] as const;

export type AssessmentField = (typeof ASSESSMENT_FIELDS)[number];

/** The form's fields as the user typed them. */
export type AssessmentFormValues = Record<AssessmentField, string>;

export const MAX_DESCRIPTION_LENGTH = 200;

export type AssessmentFieldError = { field: AssessmentField; message: string };

type ParsedAssessment =
  | { input: AssessmentInput; error?: undefined }
  | { input?: undefined; error: AssessmentFieldError };

/**
 * Checks and tidies a submitted form, reading the deadline in a timezone.
 * Optional fields left empty become null.
 */
export function parseAssessment(
  submitted: AssessmentFormValues,
  timezone: string,
): ParsedAssessment {
  const values = { ...submitted };
  for (const field of ASSESSMENT_FIELDS) {
    // PostgreSQL fails on this character.
    values[field] = values[field].replaceAll("\0", "").trim();
  }
  const fail = (field: AssessmentField, message: string) => ({
    error: { field, message },
  });

  const type = readOption(ASSESSMENT_TYPE_LABELS, values.type);
  if (!type) return fail("type", "Choose a type.");

  const typeDescription = type === "OTHER" ? values.typeDescription : "";
  if (typeDescription.length > MAX_DESCRIPTION_LENGTH) {
    return fail(
      "typeDescription",
      `Shorten this to ${MAX_DESCRIPTION_LENGTH} characters.`,
    );
  }

  const deadline = values.deadline
    ? parseLocalDateTime(values.deadline, timezone)
    : null;
  // The last hours of 9999 can be in 10000 in UTC, which cannot be stored.
  if (values.deadline && (!deadline || deadline.getUTCFullYear() > 9999)) {
    return fail(
      "deadline",
      "Enter a real date and time. When clocks go forward, some times are skipped.",
    );
  }

  const status = readOption(ASSESSMENT_STATUS_LABELS, values.status);
  if (!status) return fail("status", "Choose a status.");

  return {
    input: { type, typeDescription: typeDescription || null, deadline, status },
  };
}

/** Fills in the form with a saved assessment, or with a new one's defaults. */
export function toFormValues(
  assessment: AssessmentInput | undefined,
  timezone: string,
): AssessmentFormValues {
  return {
    type: assessment?.type ?? "",
    typeDescription: assessment?.typeDescription ?? "",
    deadline: assessment?.deadline
      ? getLocalDateTime(assessment.deadline, timezone)
      : "",
    status: assessment?.status ?? "PENDING",
  };
}
