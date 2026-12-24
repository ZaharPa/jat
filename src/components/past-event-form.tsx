"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { STATUS_LABELS } from "@/lib/applications/options";
import {
  savePastEvent,
  type PastEventFormState,
} from "@/lib/applications/status-actions";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { Field } from "./field";
import { Options } from "./options";
import { SelectField } from "./select-field";

const buttonClass =
  "rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium disabled:opacity-60 dark:border-zinc-600";

type PastEventFormProps = {
  applicationId: string;
  /** The user's setting. Without one, the browser's timezone is used. */
  timezone: string | null | undefined;
};

/** A button that opens a form for adding a past event to the history. */
export function PastEventForm({ applicationId, timezone }: PastEventFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");

  if (!isOpen) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setMessage("");
            setIsOpen(true);
          }}
          className={buttonClass}
        >
          Add a past event
        </button>
        <p role="status" className="text-sm empty:hidden">
          {message}
        </p>
      </div>
    );
  }

  return (
    <OpenForm
      applicationId={applicationId}
      timezone={timezone}
      onClose={(newMessage) => {
        setMessage(newMessage);
        setIsOpen(false);
      }}
    />
  );
}

type OpenFormProps = PastEventFormProps & { onClose: (message: string) => void };

function OpenForm({ applicationId, timezone, onClose }: OpenFormProps) {
  const [state, formAction, pending] = useActionState(
    async (previous: PastEventFormState, formData: FormData) => {
      const next = await savePastEvent(applicationId, previous, formData);
      if (next.isSaved) onClose("Past event added.");
      return next;
    },
    {},
  );
  const browserTimezone = useBrowserTimezone();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.scrollIntoView({ block: "nearest" });
  }, []);

  useEffect(() => {
    if (!state.error?.field) return;
    const target = form.current?.querySelector<HTMLElement>(
      `[name="${state.error.field}"]`,
    );
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [state]);

  const errorFor = (field: string) =>
    state.error?.field === field ? state.error.message : undefined;

  return (
    <form
      ref={form}
      action={formAction}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex max-w-lg flex-col gap-4 rounded-md border border-zinc-300 p-4 dark:border-zinc-700"
    >
      <p className="text-sm">
        Add something that happened earlier. The current status stays the same.
      </p>
      <input type="hidden" name="browserTimezone" value={browserTimezone ?? ""} />
      <SelectField
        label="Changed to"
        name="newStatus"
        required
        autoFocus
        error={errorFor("newStatus")}
      >
        <option value="">Choose a status</option>
        <Options labels={STATUS_LABELS} />
      </SelectField>
      <SelectField
        label="Changed from (optional)"
        name="previousStatus"
        error={errorFor("previousStatus")}
      >
        <option value="">Not known</option>
        <Options labels={STATUS_LABELS} />
      </SelectField>
      <Field
        label="Date and time"
        name="changedAt"
        type="datetime-local"
        hint={`Timezone: ${(timezone || browserTimezone || "UTC").replaceAll("_", " ")}`}
        error={errorFor("changedAt")}
      />
      <p
        role="alert"
        className="text-sm text-red-700 empty:hidden dark:text-red-400"
      >
        {state.error && !state.error.field && state.error.message}
      </p>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={buttonClass}>
          Add event
        </button>
        <button
          type="button"
          onClick={() => onClose("")}
          className={buttonClass}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
