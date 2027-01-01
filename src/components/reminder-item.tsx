"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { removeReminder, saveCompleted } from "@/lib/reminders/actions";
import type { ApplicationOption } from "@/lib/reminders/application-options";
import type { ReminderInput } from "@/lib/reminders/reminder-input";
import { SECTION_LABELS, type ReminderSection } from "@/lib/reminders/sections";
import { ConfirmDelete } from "./confirm-delete";
import { DateTime } from "./date-time";
import { ReminderForm } from "./reminder-form";
import { REMINDER_TONES } from "./tones";

/** As long as the animations of a completed reminder in motion.css. */
const STEP_MS = 250;

/** Gives an animation time to finish, if there is one. */
const waitForMotion = () =>
  new Promise<void>((resolve) => {
    const isStill = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setTimeout(resolve, isStill ? 0 : STEP_MS);
  });

export type Reminder = ReminderInput & {
  id: string;
  completedAt: Date | null;
  application: { jobTitle: string; company: { name: string } } | null;
};

type ReminderItemProps = {
  reminder: Reminder;
  section: ReminderSection;
  timezone: string | null | undefined;
  /**
   * On the page with all reminders, the applications to choose from. Without
   * them, the reminder does not say which application it is for.
   */
  applications?: ApplicationOption[];
  /** Leaves out the controls for changing it. */
  readOnly?: boolean;
  /** Called after a change that can move it to another section. */
  onChanged?: () => void;
};

/** A reminder in a list, with controls for completing and changing it. */
export function ReminderItem({
  reminder,
  section,
  timezone,
  applications,
  readOnly = false,
  onChanged,
}: ReminderItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [wasEdited, setWasEdited] = useState(false);
  const [result, setResult] = useState<{ error?: string }>({});
  const errorMessage = useRef<HTMLParagraphElement>(null);
  const [pending, startTransition] = useTransition();
  // First a line goes through the text. Once saved, the reminder slides away.
  const [completing, setCompleting] = useState<"striking" | "leaving">();
  const { id, text, dueAt, completedAt, applicationId, application } = reminder;
  const summaryId = `reminder-${id}`;

  // It is below the buttons, where it can be out of sight.
  useEffect(() => {
    if (result.error)
      errorMessage.current?.scrollIntoView({ block: "nearest" });
  }, [result]);

  if (isEditing && !readOnly) {
    return (
      <li className="row">
        <ReminderForm
          reminder={reminder}
          applications={applications}
          timezone={timezone}
          onClose={(saved) => {
            setWasEdited(true);
            setIsEditing(false);
            setResult({});
            if (saved) onChanged?.();
          }}
        />
      </li>
    );
  }

  return (
    <li
      className={`row flex flex-col gap-1 [overflow-wrap:anywhere] ${completing === "leaving" ? "leaving" : ""}`}
    >
      <div id={summaryId} className="flex flex-col items-start gap-0.5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={`item-title ${completedAt ? "line-through" : ""}`}>
            <span className={completing && "strike"}>{text}</span>
          </span>
          {/* The page with all reminders has headings for this. */}
          {!applications && (section === "overdue" || completedAt) && (
            <span data-tone={REMINDER_TONES[section]} className="pill">
              {SECTION_LABELS[section]}
            </span>
          )}
        </p>
        <p className="flex flex-wrap gap-x-4 text-sm">
          <span>
            {dueAt ? (
              <>
                Deadline: <DateTime date={dueAt} timezone={timezone} />
              </>
            ) : (
              "No deadline"
            )}
          </span>
          {completedAt && (
            <span>
              Completed: <DateTime date={completedAt} timezone={timezone} />
            </span>
          )}
        </p>
        {applications && application && (
          <Link href={`/applications/${applicationId}`} className="link">
            {application.jobTitle} at {application.company.name}
          </Link>
        )}
      </div>
      {!readOnly && (
        <div className="flex flex-wrap items-start gap-x-4">
          <button
            type="button"
            aria-describedby={summaryId}
            // Not disabled, because that would take the keyboard's focus away.
            aria-disabled={pending}
            onClick={() => {
              if (pending) return;
              if (!completedAt) setCompleting("striking");
              startTransition(async () => {
                const [next] = await Promise.all([
                  saveCompleted(id, !completedAt),
                  !completedAt && waitForMotion(),
                ]);
                if (!completedAt && !next.error) {
                  setCompleting("leaving");
                  await waitForMotion();
                }
                // Together with the new lists, so it does not come back first.
                startTransition(() => {
                  setCompleting(undefined);
                  setResult(next);
                  if (!next.error) onChanged?.();
                });
              });
            }}
            className="action"
          >
            {completedAt ? "Reopen" : "Complete"}
          </button>
          <button
            type="button"
            // Keyboard users continue from here when the form closes.
            autoFocus={wasEdited}
            aria-describedby={summaryId}
            onClick={() => setIsEditing(true)}
            className="action"
          >
            Edit reminder
          </button>
          <ConfirmDelete
            label="Delete reminder"
            question="Delete this reminder? This cannot be undone."
            action={removeReminder.bind(null, id)}
            describedBy={summaryId}
          />
        </div>
      )}
      <p
        ref={errorMessage}
        role="alert"
        className="text-sm font-medium text-error empty:hidden"
      >
        {result.error}
      </p>
    </li>
  );
}
