"use client";

import { useId, useRef, useState, useTransition } from "react";
import { suggestFromVacancy } from "@/lib/vacancies/actions";
import type { VacancyResult } from "@/lib/vacancies/vacancies";
import { FieldNotes, getNoteProps } from "./field";

type VacancyBoxProps = {
  /** The outside service that gets the text. */
  aiService: string;
  onRead: (result: Extract<VacancyResult, { error?: undefined }>) => void;
};

/** Takes a vacancy's text and has AI find the form's values in it. */
export function VacancyBox({ aiService, onRead }: VacancyBoxProps) {
  const id = useId();
  const text = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const hint = `This sends the pasted text to ${aiService}, an outside AI service. JAT sends nothing else about you. Nothing is saved until you save the application.`;

  function read() {
    if (pending) return;
    const formData = new FormData();
    formData.set("vacancy", text.current?.value ?? "");
    setError(undefined);
    startTransition(async () => {
      const result = await suggestFromVacancy(formData);
      if (result.error === undefined) return onRead(result);
      setError(result.error);
      text.current?.focus();
    });
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex max-w-lg flex-col gap-3 rounded-md border border-zinc-400 p-4 dark:border-zinc-600"
    >
      <h2 id={`${id}-title`} className="text-lg font-semibold tracking-tight">
        Fill in from a vacancy
      </h2>
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          Text of the vacancy
        </label>
        {/* No maxLength: browsers would cut off a long text without a word. */}
        <textarea
          ref={text}
          id={id}
          rows={6}
          {...getNoteProps(id, hint, error)}
          className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        />
        <FieldNotes name={id} hint={hint} error={error} />
      </div>
      {/* Side by side, so the message is in view when the button is. */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          // Not disabled, because that would take the keyboard's focus away.
          aria-disabled={pending}
          onClick={read}
          className="rounded-md border border-zinc-400 px-4 py-2 font-medium aria-disabled:opacity-60 dark:border-zinc-600"
        >
          Fill in the form
        </button>
        <p role="status" className="text-sm empty:hidden">
          {pending && "Reading the vacancy. Up to 30 seconds."}
        </p>
      </div>
    </section>
  );
}
