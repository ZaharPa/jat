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

const HINT = "For bold text, type **bold**.";

/** A button that opens a form for adding a note. */
export function AddNote({ applicationId }: { applicationId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [message, setMessage] = useState("");

  if (isOpen) {
    return (
      <div data-tone="stone" className="slab w-full p-4 sm:p-5">
        <NoteForm
          target={{ applicationId }}
          onClose={(isSaved) => {
            setMessage(isSaved ? "Note added." : "");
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
        className="btn"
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
      className="flex w-full flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="label">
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
          className="input"
        />
        <FieldNotes name={id} hint={HINT} error={state.error} />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">
          Save note
        </button>
        <button type="button" onClick={() => onClose(false)} className="btn">
          Cancel
        </button>
      </div>
    </form>
  );
}
