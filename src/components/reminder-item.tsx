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

const buttonClass =
  "rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium aria-disabled:opacity-60 dark:border-zinc-600";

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
  const { id, text, dueAt, completedAt, applicationId, application } = reminder;
  const summaryId = `reminder-${id}`;

  // It is below the buttons, where it can be out of sight.
  useEffect(() => {
    if (result.error) errorMessage.current?.scrollIntoView({ block: "nearest" });
  }, [result]);

  if (isEditing && !readOnly) {
    return (
      <li className="py-3">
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
    <li className="flex flex-col gap-2 py-3 [overflow-wrap:anywhere]">
      <div id={summaryId} className="flex flex-col gap-2">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium">{text}</span>
          {/* The page with all reminders has headings for this. */}
          {!applications && (section === "overdue" || completedAt) && (
            <span className="rounded-full border border-current px-2 py-0.5 text-xs">
              {SECTION_LABELS[section]}
            </span>
          )}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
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
          <Link
            href={`/applications/${applicationId}`}
            className="self-start text-sm underline"
          >
            {application.jobTitle} at {application.company.name}
          </Link>
        )}
      </div>
      {!readOnly && (
        <div className="flex flex-wrap items-start gap-3">
          <button
            type="button"
            aria-describedby={summaryId}
            // Not disabled, because that would take the keyboard's focus away.
            aria-disabled={pending}
            onClick={() => {
              if (pending) return;
              startTransition(async () => {
                const next = await saveCompleted(id, !completedAt);
                setResult(next);
                if (!next.error) onChanged?.();
              });
            }}
            className={buttonClass}
          >
            {completedAt ? "Reopen" : "Complete"}
          </button>
          <button
            type="button"
            // Keyboard users continue from here when the form closes.
            autoFocus={wasEdited}
            aria-describedby={summaryId}
            onClick={() => setIsEditing(true)}
            className={buttonClass}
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
        className="text-sm text-red-700 empty:hidden dark:text-red-400"
      >
        {result.error}
      </p>
    </li>
  );
}
