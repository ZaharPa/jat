"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { saveReminder, type ReminderFormState } from "@/lib/reminders/actions";
import type { ApplicationOption } from "@/lib/reminders/application-options";
import {
  MAX_TEXT_LENGTH,
  toFormValues,
  type ReminderField,
  type ReminderInput,
} from "@/lib/reminders/reminder-input";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { Field } from "./field";
import { SelectField } from "./select-field";

/** Either a fixed application, or the ones the user can choose from. */
type ApplicationChoice =
  | { applicationId: string; applications?: undefined }
  | { applicationId?: undefined; applications: ApplicationOption[] };

type AddReminderProps = ApplicationChoice & {
  /** The user's setting. Without one, the browser's timezone is used. */
  timezone: string | null | undefined;
};

/** A button that opens a form for adding a reminder. */
export function AddReminder({ timezone, ...choice }: AddReminderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [message, setMessage] = useState("");

  // On the page with all reminders, it stands out. In an application, it is a
  // part of the reminders' folder.
  const isOnOwnPage = choice.applications !== undefined;

  if (isOpen) {
    return (
      <div
        data-tone="red"
        className={
          isOnOwnPage ? "slab slab-raised w-full p-4 sm:p-5" : undefined
        }
      >
        <ReminderForm
          applicationId={choice.applicationId}
          applications={choice.applications}
          timezone={timezone}
          onClose={(saved) => {
            setMessage(saved ? "Reminder added." : "");
            setWasOpen(true);
            setIsOpen(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        // Keyboard users continue from here when the form closes.
        autoFocus={wasOpen}
        onClick={() => setIsOpen(true)}
        className={isOnOwnPage ? "btn btn-primary" : "btn"}
      >
        Add a reminder
      </button>
      <p role="status" className="text-sm empty:hidden">
        {message}
      </p>
    </div>
  );
}

type ReminderFormProps = {
  /** The reminder to change. Leave it out to add one. */
  reminder?: ReminderInput & { id: string };
  /** The application a new reminder is for, if the user cannot choose. */
  applicationId?: string;
  /** Lets the user choose an application, or none. */
  applications?: ApplicationOption[];
  timezone: string | null | undefined;
  onClose: (saved: boolean) => void;
};

export function ReminderForm({
  reminder,
  applicationId,
  applications,
  timezone,
  onClose,
}: ReminderFormProps) {
  const [state, formAction, pending] = useActionState(
    async (_previous: ReminderFormState, formData: FormData) => {
      const next = await saveReminder(reminder?.id ?? null, formData);
      if (next.saved) onClose(true);
      return next;
    },
    {},
  );
  const browserTimezone = useBrowserTimezone();
  // Kept while the form is open, so that the typed time keeps its meaning.
  const [shownTimezone] = useState(timezone || browserTimezone || "UTC");
  const [values] = useState(() => toFormValues(reminder, shownTimezone));
  // Several of these forms can be open at once.
  const id = useId();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.scrollIntoView({ block: "nearest" });
  }, []);

  // The user pressed Save at the bottom, where the problem can be out of sight.
  useEffect(() => {
    if (!state.error?.field) return;
    const target = form.current?.querySelector<HTMLElement>(
      `[name="${state.error.field}"]`,
    );
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [state]);

  const errorFor = (field: ReminderField) =>
    state.error?.field === field ? state.error.message : undefined;
  // Without a list to choose from, nothing else would show this error.
  const formError =
    state.error?.field &&
    (state.error.field !== "applicationId" || applications)
      ? undefined
      : state.error?.message;

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex w-full flex-col gap-4"
    >
      <input type="hidden" name="timezone" value={shownTimezone} />
      <div className="fields">
        <Field
          label="What to remember"
          id={`${id}text`}
          name="text"
          autoFocus
          maxLength={MAX_TEXT_LENGTH}
          defaultValue={values.text}
          error={errorFor("text")}
        />
        <Field
          label="Deadline (optional)"
          id={`${id}dueAt`}
          name="dueAt"
          type="datetime-local"
          required={false}
          hint={`Timezone: ${shownTimezone.replaceAll("_", " ")}`}
          defaultValue={values.dueAt}
          error={errorFor("dueAt")}
        />
        {applications ? (
          <SelectField
            label="Application (optional)"
            id={`${id}applicationId`}
            name="applicationId"
            defaultValue={values.applicationId}
            error={errorFor("applicationId")}
          >
            <option value="">None</option>
            {applications.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </SelectField>
        ) : (
          <input
            type="hidden"
            name="applicationId"
            value={applicationId ?? values.applicationId}
          />
        )}
      </div>
      <p role="alert" className="text-sm font-medium text-error empty:hidden">
        {formError}
      </p>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">
          Save reminder
        </button>
        <button type="button" onClick={() => onClose(false)} className="btn">
          Cancel
        </button>
      </div>
    </form>
  );
}
