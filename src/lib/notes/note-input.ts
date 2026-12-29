export const MAX_NOTE_LENGTH = 10_000;

/** The first one is the default. Kept in the page's address as `notes`. */
export const NOTE_SORT_LABELS = {
  added: "Newest added",
  changed: "Last changed",
} as const;

export type NoteSort = keyof typeof NOTE_SORT_LABELS;

/** Reads the sort order from the page's address. */
export function parseNoteSort(value: string | string[] | undefined): NoteSort {
  return value === "changed" ? "changed" : "added";
}

type ParsedNote =
  | { text: string; error?: undefined }
  | { text?: undefined; error: string };

/** Checks and tidies a note's text. */
export function parseNote(submitted: string): ParsedNote {
  const text = submitted
    // Browsers submit line breaks as two characters but count them as one.
    .replaceAll("\r\n", "\n")
    // PostgreSQL fails on this character.
    .replaceAll("\0", "")
    .trim();
  if (!text) return { error: "Write something in the note." };
  if (text.length > MAX_NOTE_LENGTH) {
    const max = MAX_NOTE_LENGTH.toLocaleString("en");
    return { error: `Shorten the note to ${max} characters.` };
  }
  return { text };
}
