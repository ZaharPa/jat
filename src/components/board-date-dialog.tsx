"use client";

import { useEffect, useId, useRef } from "react";
import { ApplicationDateQuestion } from "./application-date-question";

type BoardDateDialogProps = {
  title: string;
  suggestedDate: string;
  error?: string;
  pending: boolean;
  /** Gets the form's answer: a date, or the choice to leave it out. */
  onSave: (answer: FormData) => void;
  onCancel: () => void;
};

/**
 * Asks for a missing application date before a card moves. It is a dialog
 * because a column is too narrow, and can be out of sight.
 */
export function BoardDateDialog({
  title,
  suggestedDate,
  error,
  pending,
  onSave,
  onCancel,
}: BoardDateDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const question = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    question.current?.focus();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      // The Escape key. While saving, it is too late to cancel.
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onCancel();
      }}
      className="dialog m-auto w-full max-w-md rounded-[22px] border-3 border-line bg-paper p-5 text-text shadow-[5px_5px_0_var(--shadow)] backdrop:bg-black/50"
    >
      <form
        ref={form}
        onSubmit={(event) => {
          event.preventDefault();
          onSave(new FormData(event.currentTarget));
        }}
        className="flex flex-col items-start gap-3"
      >
        <h2
          id={titleId}
          className="text-xl font-extrabold [overflow-wrap:anywhere]"
        >
          {title}
        </h2>
        <ApplicationDateQuestion
          ref={question}
          suggestedDate={suggestedDate}
          error={error}
          pending={pending}
          onSkip={() => {
            const answer = new FormData(form.current!);
            answer.set("withoutDate", "yes");
            onSave(answer);
          }}
        />
        <button
          type="button"
          disabled={pending}
          onClick={onCancel}
          className="btn"
        >
          Cancel
        </button>
      </form>
    </dialog>
  );
}
