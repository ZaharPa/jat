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
import {
  saveStatus,
  type StatusFormState,
} from "@/lib/applications/status-actions";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { ApplicationDateQuestion } from "./application-date-question";
import { throwConfetti } from "./confetti";
import { Options } from "./options";
import { SelectField } from "./select-field";

type StatusFormProps = {
  applicationId: string;
  status: ApplicationStatus;
};

/** Changes the status, asking for a missing application date first. */
export function StatusForm({ applicationId, status }: StatusFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: StatusFormState, formData: FormData) => {
      const saved = await saveStatus(applicationId, previous, formData);
      if (saved.savedStatus === "OFFER" && status !== "OFFER" && form.current) {
        throwConfetti(form.current);
      }
      return saved;
    },
    {},
  );
  // A choice counts until the status changes, which can also happen elsewhere on
  // the page.
  const [chosen, setChosen] = useState<{ value: string; before: string }>();
  const browserTimezone = useBrowserTimezone();
  const question = useRef<HTMLDivElement>(null);

  const value = chosen?.before === status ? chosen.value : status;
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
      className="flex max-w-lg flex-col gap-3"
    >
      <input
        type="hidden"
        name="browserTimezone"
        value={browserTimezone ?? ""}
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-40 flex-1">
          <SelectField
            label="Status"
            name="status"
            value={value}
            onChange={(event) =>
              setChosen({ value: event.target.value, before: status })
            }
          >
            <Options labels={STATUS_LABELS} />
          </SelectField>
        </div>
        <button type="submit" disabled={pending} className="btn btn-raised">
          Change status
        </button>
      </div>
      {asked && (
        <ApplicationDateQuestion
          // A suggested date is for one status only.
          key={asked.status}
          ref={question}
          suggestedDate={asked.suggestedDate}
          error={state.error}
          pending={pending}
          onSkip={() => submit(true)}
        />
      )}
      {!state.asksForDate && (
        <p role="alert" className="text-sm font-medium text-error empty:hidden">
          {state.error}
        </p>
      )}
      <p role="status" className="text-sm empty:hidden">
        {state.savedStatus === status && state.message}
      </p>
    </form>
  );
}
