"use client";

import { useState } from "react";
import { removeNote } from "@/lib/notes/actions";
import { splitBoldText } from "@/lib/notes/bold-text";
import { ConfirmDelete } from "./confirm-delete";
import { DateTime } from "./date-time";
import { NoteForm } from "./note-form";

type NoteItemProps = {
  note: { id: string; text: string; createdAt: Date; updatedAt: Date };
  timezone: string | null | undefined;
  /** Leaves out the controls for changing it. */
  readOnly: boolean;
};

/** A note in a list, with controls for editing and deleting it. */
export function NoteItem({ note, timezone, readOnly }: NoteItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [wasEdited, setWasEdited] = useState(false);
  const textId = `note-${note.id}`;

  if (isEditing && !readOnly) {
    return (
      <li className="row">
        <NoteForm
          target={{ noteId: note.id }}
          text={note.text}
          onClose={() => {
            setWasEdited(true);
            setIsEditing(false);
          }}
        />
      </li>
    );
  }

  return (
    <li className="row flex flex-col gap-1.5">
      <p id={textId} className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {splitBoldText(note.text).map((part, index) =>
          part.isBold ? <strong key={index}>{part.text}</strong> : part.text,
        )}
      </p>
      <p className="text-sm text-muted">
        <DateTime date={note.createdAt} timezone={timezone} />
        {note.updatedAt.getTime() !== note.createdAt.getTime() && (
          <>
            , changed <DateTime date={note.updatedAt} timezone={timezone} />
          </>
        )}
      </p>
      {!readOnly && (
        <div className="flex flex-wrap items-start gap-x-4">
          <button
            type="button"
            // Keyboard users continue from here when the form closes.
            autoFocus={wasEdited}
            aria-describedby={textId}
            onClick={() => setIsEditing(true)}
            className="action"
          >
            Edit note
          </button>
          <ConfirmDelete
            label="Delete note"
            question="Delete this note? This cannot be undone."
            action={removeNote.bind(null, note.id)}
            describedBy={textId}
          />
        </div>
      )}
    </li>
  );
}
