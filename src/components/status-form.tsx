"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import { saveStatus } from "@/lib/applications/status-actions";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { Field } from "./field";
import { Options } from "./options";
import { questionButtonClass, questionClass } from "./question-styles";
import { SelectField } from "./select-field";

type StatusFormProps = {
  applicationId: string;
  status: ApplicationStatus;
};

/** Changes the status, asking for a missing application date first. */
export function StatusForm({ applicationId, status }: StatusFormProps) {
  const [state, formAction, pending] = useActionState(
    saveStatus.bind(null, applicationId),
    {},
  );
  const [chosen, setChosen] = useState<string>();
  const browserTimezone = useBrowserTimezone();
  const form = useRef<HTMLFormElement>(null);
  const question = useRef<HTMLDivElement>(null);

  const value = chosen ?? status;
  // The question is about one status, so choosing another one withdraws it.
  const asked =
    state.asksForDate?.status === value ? state.asksForDate : undefined;

  useEffect(() => {
    if (!state.asksForDate) return;
    question.current?.focus({ preventScroll: true });
    question.current?.scrollIntoView({ block: "center" });
  }, [state]);

  function submit(withoutDate: boolean) {
    const formData = new FormData(form.current!);
    if (withoutDate) formData.set("withoutDate", "yes");
    startTransition(() => formAction(formData));
  }

  return (
    <form
      ref={form}
      action={formAction}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was chosen.
        event.preventDefault();
        submit(false);
      }}
      className="flex max-w-lg flex-col gap-4"
    >
      <input type="hidden" name="browserTimezone" value={browserTimezone ?? ""} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-40 flex-1">
          <SelectField
            label="Status"
            name="status"
            value={value}
            onChange={(event) => setChosen(event.target.value)}
          >
            <Options labels={STATUS_LABELS} />
          </SelectField>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-zinc-400 px-4 py-2 font-medium disabled:opacity-60 dark:border-zinc-600"
        >
          Change status
        </button>
      </div>
      {asked && (
        <div ref={question} role="alert" tabIndex={-1} className={questionClass}>
          <p>
            <strong>Not changed yet.</strong> When did you apply? Applications
            without a date are left out of the response rate.
          </p>
          <Field
            key={asked.status}
            label="Application date"
            name="appliedOn"
            type="date"
            defaultValue={asked.suggestedDate}
            error={state.error}
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className={questionButtonClass}
            >
              Save with date
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => submit(true)}
              className={questionButtonClass}
            >
              Save without a date
            </button>
          </div>
        </div>
      )}
      {!state.asksForDate && (
        <p
          role="alert"
          className="text-sm text-red-700 empty:hidden dark:text-red-400"
        >
          {state.error}
        </p>
      )}
      <p role="status" className="text-sm empty:hidden">
        {state.message}
      </p>
    </form>
  );
}
