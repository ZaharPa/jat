"use server";

import { revalidatePath } from "next/cache";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { requireUser } from "@/lib/auth/session";
import {
  getLocalDate,
  isTimezone,
  parseLocalDateTime,
} from "@/lib/time/local-time";
import { getText } from "@/lib/validation/form-data";
import { parseDateOnly, readOption } from "./application-input";
import { getApplication } from "./applications";
import { isSubmittedStatus, STATUS_LABELS } from "./options";
import { addPastEvent, changeStatus, setMistake } from "./status-history";

const NOT_SAVED = {
  "not-found": "Not saved. This application no longer exists.",
  archived: "Not saved. This application is archived. Restore it to change it.",
};

/** The user's setting, or the timezone their browser sent with the form. */
function getTimezone(user: { timezone?: string | null }, formData: FormData) {
  const fromBrowser = getText(formData, "browserTimezone");
  return user.timezone || (isTimezone(fromBrowser) ? fromBrowser : "UTC");
}

export type StatusFormState = {
  error?: string;
  message?: string;
  /** The status that the message is about. */
  savedStatus?: ApplicationStatus;
  /** Nothing was saved yet, because this status needs a date or a refusal. */
  asksForDate?: { status: ApplicationStatus; suggestedDate: string };
};

/**
 * Changes an application's status. `withoutDate` in the form means the user
 * chose to leave the application date out.
 */
export async function saveStatus(
  id: string,
  _previous: StatusFormState,
  formData: FormData,
): Promise<StatusFormState> {
  const user = await requireUser();

  const status = readOption(STATUS_LABELS, getText(formData, "status"));
  if (!status) return { error: "Choose a status from the list." };

  const application = await getApplication(user.id, id);
  if (!application) return { error: NOT_SAVED["not-found"] };
  // Checked again when saving. This avoids asking for a date in vain.
  if (application.archivedAt) return { error: NOT_SAVED.archived };

  let appliedOn: Date | null = null;
  if (
    status !== application.status &&
    isSubmittedStatus(status) &&
    !application.appliedOn &&
    getText(formData, "withoutDate") !== "yes"
  ) {
    const typed = getText(formData, "appliedOn");
    appliedOn = parseDateOnly(typed);
    if (!appliedOn) {
      return {
        error: typed ? "Enter a real date." : undefined,
        asksForDate: {
          status,
          // For later stages, today is unlikely to be the day they applied.
          suggestedDate:
            status === "APPLIED"
              ? getLocalDate(new Date(), getTimezone(user, formData))
              : "",
        },
      };
    }
  }

  const result = await changeStatus(user.id, id, { status, appliedOn });
  if (result === "not-found" || result === "archived") {
    return { error: NOT_SAVED[result] };
  }

  revalidatePath("/applications", "layout");
  const label = STATUS_LABELS[status];
  return {
    savedStatus: status,
    message:
      result === "changed"
        ? `Status changed to ${label}.`
        : `The status is already ${label}.`,
  };
}

export type PastEventFormState = {
  error?: {
    field?: "newStatus" | "previousStatus" | "changedAt";
    message: string;
  };
  isSaved?: boolean;
};

/** Adds a past event to an application's history. */
export async function savePastEvent(
  applicationId: string,
  _previous: PastEventFormState,
  formData: FormData,
): Promise<PastEventFormState> {
  const user = await requireUser();

  const newStatus = readOption(STATUS_LABELS, getText(formData, "newStatus"));
  if (!newStatus) {
    return { error: { field: "newStatus", message: "Choose a status." } };
  }
  const previousStatus = readOption(
    STATUS_LABELS,
    getText(formData, "previousStatus"),
  );
  if (previousStatus === undefined || previousStatus === newStatus) {
    return {
      error: {
        field: "previousStatus",
        message: "Choose a different status, or “Not known”.",
      },
    };
  }
  const changedAt = parseLocalDateTime(
    getText(formData, "changedAt"),
    getTimezone(user, formData),
  );
  if (!changedAt) {
    return {
      error: { field: "changedAt", message: "Enter a real date and time." },
    };
  }
  if (changedAt > new Date()) {
    return {
      error: { field: "changedAt", message: "Enter a time that has passed." },
    };
  }

  const result = await addPastEvent(user.id, applicationId, {
    previousStatus,
    newStatus,
    changedAt,
  });
  if (result !== "added") return { error: { message: NOT_SAVED[result] } };

  revalidatePath("/applications", "layout");
  return { isSaved: true };
}

/** Marks a history entry as a mistake or removes the mark. */
export async function saveMistake(
  entryId: string,
  isMistake: boolean,
): Promise<{ error?: string }> {
  const user = await requireUser();

  const result = await setMistake(user.id, entryId, isMistake);
  if (result === "not-found") {
    return { error: "Not saved. This entry no longer exists." };
  }
  if (result === "archived") return { error: NOT_SAVED.archived };
  revalidatePath("/applications", "layout");
  return {};
}
