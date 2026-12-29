"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  saveNote,
  type NoteFormState,
  type NoteTarget,
} from "@/lib/notes/actions";
import { MAX_NOTE_LENGTH } from "@/lib/notes/note-input";
import { FieldNotes, getNoteProps } from "./field";

const buttonClass =
  "rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium disabled:opacity-60 dark:border-zinc-600";

const HINT = "For bold text, type **bold**.";

/** A button that opens a form for adding a note. */
export function AddNote({ applicationId }: { applicationId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [message, setMessage] = useState("");

  if (isOpen) {
    return (
      <NoteForm
        target={{ applicationId }}
        onClose={(isSaved) => {
          setMessage(isSaved ? "Note added." : "");
          setWasOpen(true);
          setIsOpen(false);
        }}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        // Keyboard users continue from here when the form closes.
        autoFocus={wasOpen}
        onClick={() => setIsOpen(true)}
        className={buttonClass}
      >
        Add a note
      </button>
      <p role="status" className="text-sm empty:hidden">
        {message}
      </p>
    </div>
  );
}

type NoteFormProps = {
  target: NoteTarget;
  /** The current text of a note to change. */
  text?: string;
  onClose: (isSaved: boolean) => void;
};

export function NoteForm({ target, text, onClose }: NoteFormProps) {
  const [state, formAction, pending] = useActionState(
    async (_previous: NoteFormState, formData: FormData) => {
      const next = await saveNote(target, formData);
      if (next.isSaved) onClose(true);
      return next;
    },
    {},
  );
  // Several of these forms can be open at once.
  const id = useId();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.scrollIntoView({ block: "nearest" });
  }, [state]);

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        // React empties a form after its action. This keeps what was typed.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex w-full max-w-lg flex-col gap-3"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          {text === undefined ? "New note" : "Edit note"}
        </label>
        <textarea
          id={id}
          name="text"
          rows={5}
          required
          autoFocus
          maxLength={MAX_NOTE_LENGTH}
          defaultValue={text}
          {...getNoteProps(id, HINT, state.error)}
          className="rounded-md border border-zinc-400 bg-transparent px-3 py-2 dark:border-zinc-600"
        />
        <FieldNotes name={id} hint={HINT} error={state.error} />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={buttonClass}>
          Save note
        </button>
        <button
          type="button"
          onClick={() => onClose(false)}
          className={buttonClass}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
