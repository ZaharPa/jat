"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { isTimezone } from "@/lib/time/local-time";
import { getText } from "@/lib/validation/form-data";
import {
  parseReminder,
  REMINDER_FIELDS,
  type ReminderField,
  type ReminderFormValues,
} from "./reminder-input";
import {
  createReminder,
  deleteReminder,
  setCompleted,
  updateReminder,
} from "./reminders";

export type ReminderFormState = {
  error?: { field?: ReminderField; message: string };
  saved?: boolean;
};

const ARCHIVED = "This application is archived. Restore it to change it.";
const NOT_FOUND = "Not saved. This reminder no longer exists.";

/** Adds a reminder, or changes the one with `id`. */
export async function saveReminder(
  id: string | null,
  formData: FormData,
): Promise<ReminderFormState> {
  const user = await requireUser();

  // The one the form showed. The user's setting can change while it is open.
  const shown = getText(formData, "timezone");
  const timezone = isTimezone(shown) ? shown : user.timezone || "UTC";
  const values = Object.fromEntries(
    REMINDER_FIELDS.map((field) => [field, getText(formData, field)]),
  ) as ReminderFormValues;
  const { input, error } = parseReminder(values, timezone);
  if (!input) return { error };

  const result =
    id === null
      ? await createReminder(user.id, input)
      : await updateReminder(user.id, id, input);
  switch (result) {
    case "not-found":
      return { error: { message: NOT_FOUND } };
    case "archived":
      return { error: { message: `Not saved. ${ARCHIVED}` } };
    case "no-application":
      return {
        error: {
          field: "applicationId",
          message: "Not saved. This application no longer exists.",
        },
      };
    case "application-archived":
      return {
        error: {
          field: "applicationId",
          message: "Not saved. This application is archived. Restore it first.",
        },
      };
  }

  revalidateReminders();
  return { saved: true };
}

/** Completes a reminder or reopens it. */
export async function saveCompleted(
  id: string,
  isCompleted: boolean,
): Promise<{ error?: string }> {
  const user = await requireUser();

  const result = await setCompleted(user.id, id, isCompleted);
  if (result === "not-found") return { error: NOT_FOUND };
  if (result === "archived") return { error: `Not saved. ${ARCHIVED}` };
  revalidateReminders();
  return {};
}

/** Deletes a reminder. One that is already gone needs no error. */
export async function removeReminder(id: string): Promise<{ error?: string }> {
  const user = await requireUser();

  if ((await deleteReminder(user.id, id)) === "archived") {
    return { error: `Not deleted. ${ARCHIVED}` };
  }
  revalidateReminders();
  return {};
}

/** Reminders for an application also show on its page. */
function revalidateReminders() {
  revalidatePath("/reminders");
  revalidatePath("/applications/[id]", "page");
}
