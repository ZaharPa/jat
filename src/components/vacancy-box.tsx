"use client";

import { useId, useRef, useState, useTransition } from "react";
import { suggestFromVacancy } from "@/lib/vacancies/actions";
import type { VacancyResult } from "@/lib/vacancies/vacancies";
import { Field, FieldNotes, getNoteProps } from "./field";

type VacancyBoxProps = {
  /** The outside service that gets the text. */
  aiService: string;
  onRead: (result: Extract<VacancyResult, { error?: undefined }>) => void;
  /** Keeps a link that could not be read. */
  onLinkFailed: (link: string) => void;
};

/** Takes a vacancy, and has AI find the form's values in it. */
export function VacancyBox({ aiService, onRead, onLinkFailed }: VacancyBoxProps) {
  const id = useId();
  const linkId = `${id}-link`;
  const box = useRef<HTMLElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const [failure, setFailure] = useState<{ field: "link" | "text"; error: string }>();
  const [pending, startTransition] = useTransition();
  const hint = `JAT opens the link only if you paste no text. It sends the vacancy to ${aiService}, an outside AI service, and nothing else about you. Nothing is saved until you save the application.`;
  const errorFor = (field: "link" | "text") =>
    failure?.field === field ? failure.error : undefined;

  function read() {
    if (pending) return;
    const link = box.current!.querySelector("input")!;
    const pasted = text.current!;
    const sent = { link: link.value, text: pasted.value };
    const formData = new FormData();
    formData.set("link", sent.link);
    formData.set("text", sent.text);
    setFailure(undefined);
    startTransition(async () => {
      const result = await suggestFromVacancy(formData);
      if (result.error === undefined) {
        // Otherwise the next link could be read with this vacancy's text.
        if (link.value === sent.link) link.value = "";
        if (pasted.value === sent.text) pasted.value = "";
        return onRead(result);
      }
      setFailure(result);
      if (result.link) onLinkFailed(result.link);
      (result.field === "link" ? link : pasted).focus();
    });
  }

  return (
    <section
      ref={box}
      aria-labelledby={`${id}-title`}
      className="flex max-w-lg flex-col gap-3 rounded-md border border-zinc-400 p-4 dark:border-zinc-600"
    >
      <h2 id={`${id}-title`} className="text-lg font-semibold tracking-tight">
        Fill in from a vacancy
      </h2>
      <Field
        label="Link to the vacancy"
        id={linkId}
        name="link"
        // Not type="url", which refuses addresses without https://.
        inputMode="url"
        required={false}
        onKeyDown={(event) => {
          if (event.key === "Enter") read();
        }}
        error={errorFor("link")}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          Or paste the text of the vacancy
        </label>
        {/* No maxLength: browsers would cut off a long text without a word. */}
        <textarea
          ref={text}
          id={id}
          rows={4}
          {...getNoteProps(id, hint, errorFor("text"))}
          className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        />
        <FieldNotes name={id} hint={hint} error={errorFor("text")} />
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
          {pending && "Reading the vacancy. Up to 40 seconds."}
        </p>
      </div>
    </section>
  );
}
