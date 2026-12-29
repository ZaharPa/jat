import type { InterviewOutcome, InterviewType } from "@/generated/prisma/enums";
import { readOption } from "@/lib/applications/application-input";
import { getLocalDateTime, parseLocalDateTime } from "@/lib/time/local-time";
import { parseWebAddress } from "@/lib/validation/web-address";
import { INTERVIEW_TYPE_LABELS, OUTCOME_LABELS } from "./options";

export type InterviewInput = {
  type: InterviewType;
  /** Only for the type OTHER. */
  typeDescription: string | null;
  scheduledAt: Date;
  durationMinutes: number | null;
  location: string | null;
  outcome: InterviewOutcome;
};

/** The names of the form's fields. */
export const INTERVIEW_FIELDS = [
  "type",
  "typeDescription",
  "scheduledAt",
  "durationMinutes",
  "location",
  "outcome",
] as const;

export type InterviewField = (typeof INTERVIEW_FIELDS)[number];

/** The form's fields as the user typed them. */
export type InterviewFormValues = Record<InterviewField, string>;

export const MAX_LENGTHS = {
  typeDescription: 200,
  // Meeting addresses can be long.
  location: 2_000,
} as const satisfies Partial<Record<InterviewField, number>>;

const MAX_DURATION_MINUTES = 24 * 60;

export type InterviewFieldError = { field: InterviewField; message: string };

type ParsedInterview =
  | { input: InterviewInput; error?: undefined }
  | { input?: undefined; error: InterviewFieldError };

/**
 * Checks and tidies a submitted form, reading the time in a timezone. Optional
 * fields left empty become null.
 */
export function parseInterview(
  submitted: InterviewFormValues,
  timezone: string,
): ParsedInterview {
  const values = { ...submitted };
  for (const field of INTERVIEW_FIELDS) {
    // PostgreSQL fails on this character.
    values[field] = values[field].replaceAll("\0", "").trim();
  }
  const fail = (field: InterviewField, message: string) => ({
    error: { field, message },
  });

  const type = readOption(INTERVIEW_TYPE_LABELS, values.type);
  if (!type) return fail("type", "Choose a type.");
  if (type !== "OTHER") values.typeDescription = "";

  for (const field of Object.keys(MAX_LENGTHS) as (keyof typeof MAX_LENGTHS)[]) {
    if (values[field].length > MAX_LENGTHS[field]) {
      const max = MAX_LENGTHS[field].toLocaleString("en");
      return fail(field, `Shorten this to ${max} characters.`);
    }
  }

  if (!values.scheduledAt) return fail("scheduledAt", "Enter a date and time.");
  const scheduledAt = parseLocalDateTime(values.scheduledAt, timezone);
  // The last hours of 9999 can be in 10000 in UTC, which cannot be stored.
  if (!scheduledAt || scheduledAt.getUTCFullYear() > 9999) {
    return fail(
      "scheduledAt",
      "Enter a real date and time. When clocks go forward, some times are skipped.",
    );
  }

  const durationMinutes = values.durationMinutes
    ? Number(values.durationMinutes)
    : null;
  if (
    durationMinutes !== null &&
    (!/^\d+$/.test(values.durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > MAX_DURATION_MINUTES)
  ) {
    const max = MAX_DURATION_MINUTES.toLocaleString("en");
    return fail(
      "durationMinutes",
      `Enter whole minutes from 1 to ${max}, such as 45.`,
    );
  }

  const outcome = readOption(OUTCOME_LABELS, values.outcome);
  if (!outcome) return fail("outcome", "Choose an outcome.");

  return {
    input: {
      type,
      typeDescription: values.typeDescription || null,
      scheduledAt,
      durationMinutes,
      location: values.location || null,
      outcome,
    },
  };
}

/** Fills in the form with a saved interview, or with a new one's defaults. */
export function toFormValues(
  interview: InterviewInput | undefined,
  timezone: string,
): InterviewFormValues {
  return {
    type: interview?.type ?? "",
    typeDescription: interview?.typeDescription ?? "",
    scheduledAt: interview
      ? getLocalDateTime(interview.scheduledAt, timezone)
      : "",
    durationMinutes: interview?.durationMinutes?.toString() ?? "",
    location: interview?.location ?? "",
    outcome: interview?.outcome ?? "PENDING",
  };
}

/** Formats a duration, such as "1 h 30 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} min`]
    .filter(Boolean)
    .join(" ");
}

/**
 * Returns the address to open if a location is a meeting's web address, or null
 * if it is a place. Without https://, it needs a path: meet.google.com/abc.
 */
export function getMeetingUrl(location: string): string | null {
  const isAddress = /^(https?:\/\/|[a-z\d.-]+\.[a-z]{2,}\/)\S+$/i.test(location);
  return isAddress ? parseWebAddress(location) : null;
}
