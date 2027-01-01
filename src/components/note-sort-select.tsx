"use client";

import { usePathname, useRouter } from "next/navigation";
import { NOTE_SORT_LABELS, type NoteSort } from "@/lib/notes/note-input";
import { Options } from "./options";
import { SelectField } from "./select-field";

/** Chooses the order of an application's notes and keeps it in the address. */
export function NoteSortSelect({ sort }: { sort: NoteSort }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <SelectField
      label="Sort notes by"
      name="noteSort"
      defaultValue={sort}
      onChange={(event) => {
        const { value } = event.target;
        // Replaces the address, so Back still leaves the application.
        router.replace(
          value === "added" ? pathname : `${pathname}?notes=${value}`,
          {
            scroll: false,
          },
        );
      }}
    >
      <Options labels={NOTE_SORT_LABELS} />
    </SelectField>
  );
}
