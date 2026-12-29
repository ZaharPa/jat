"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { getText } from "@/lib/validation/form-data";
import { parseNote } from "./note-input";
import { createNote, deleteNote, updateNote } from "./notes";

/** The note to change, or the application to add a new one to. */
export type NoteTarget = { noteId: string } | { applicationId: string };

export type NoteFormState = { error?: string; isSaved?: boolean };

/** Adds a note or changes one. */
export async function saveNote(
  target: NoteTarget,
  formData: FormData,
): Promise<NoteFormState> {
  const user = await requireUser();

  const { text, error } = parseNote(getText(formData, "text"));
  if (text === undefined) return { error };

  const isNew = "applicationId" in target;
  const result = isNew
    ? await createNote(user.id, target.applicationId, text)
    : await updateNote(user.id, target.noteId, text);
  if (result === "archived") {
    return {
      error: "Not saved. This application is archived. Restore it to change it.",
    };
  }
  if (result === "not-found") {
    return {
      error: `Not saved. This ${isNew ? "application" : "note"} no longer exists.`,
    };
  }

  revalidatePath("/applications/[id]", "page");
  return { isSaved: true };
}

/** Deletes a note. One that is already gone needs no error. */
export async function removeNote(id: string): Promise<{ error?: string }> {
  const user = await requireUser();

  if ((await deleteNote(user.id, id)) === "archived") {
    return {
      error:
        "Not deleted. This application is archived. Restore it to change it.",
    };
  }
  revalidatePath("/applications/[id]", "page");
  return {};
}
