import { getLocalDateTime, parseLocalDateTime } from "@/lib/time/local-time";

export type ReminderInput = {
  text: string;
  dueAt: Date | null;
  /** Null for a reminder on its own. */
  applicationId: string | null;
};

/** The names of the form's fields. */
export const REMINDER_FIELDS = ["text", "dueAt", "applicationId"] as const;

export type ReminderField = (typeof REMINDER_FIELDS)[number];

/** The form's fields as the user typed them. */
export type ReminderFormValues = Record<ReminderField, string>;

export const MAX_TEXT_LENGTH = 500;

export type ReminderFieldError = { field: ReminderField; message: string };

type ParsedReminder =
  | { input: ReminderInput; error?: undefined }
  | { input?: undefined; error: ReminderFieldError };

/**
 * Checks and tidies a submitted form, reading the deadline in a timezone. Does
 * not check that the application exists.
 */
export function parseReminder(
  submitted: ReminderFormValues,
  timezone: string,
): ParsedReminder {
  const values = { ...submitted };
  for (const field of REMINDER_FIELDS) {
    // PostgreSQL fails on this character.
    values[field] = values[field].replaceAll("\0", "").trim();
  }
  const fail = (field: ReminderField, message: string) => ({
    error: { field, message },
  });

  const { text } = values;
  if (!text) return fail("text", "Enter what to remember.");
  if (text.length > MAX_TEXT_LENGTH) {
    return fail("text", `Shorten this to ${MAX_TEXT_LENGTH} characters.`);
  }

  const dueAt = values.dueAt ? parseLocalDateTime(values.dueAt, timezone) : null;
  // The last hours of 9999 can be in 10000 in UTC, which cannot be stored.
  if (values.dueAt && (!dueAt || dueAt.getUTCFullYear() > 9999)) {
    return fail(
      "dueAt",
      "Enter a real date and time. When clocks go forward, some times are skipped.",
    );
  }

  return {
    input: { text, dueAt, applicationId: values.applicationId || null },
  };
}

/** Fills in the form with a saved reminder, or leaves it empty for a new one. */
export function toFormValues(
  reminder: ReminderInput | undefined,
  timezone: string,
): ReminderFormValues {
  return {
    text: reminder?.text ?? "",
    dueAt: reminder?.dueAt ? getLocalDateTime(reminder.dueAt, timezone) : "",
    applicationId: reminder?.applicationId ?? "",
  };
}
