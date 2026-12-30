"use client";

import Link from "next/link";
import { useState } from "react";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import { Options } from "./options";
import { SelectField } from "./select-field";

export type Card = {
  id: string;
  jobTitle: string;
  companyName: string;
  status: ApplicationStatus;
  /** Ready to show. */
  appliedOn: string | null;
};

export const getMoveButtonId = (cardId: string) => `move-${cardId}`;

const buttonClass =
  "rounded-md border border-zinc-400 px-2 py-1 font-medium dark:border-zinc-600";

type BoardCardProps = {
  card: Card;
  isDragged: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: ApplicationStatus) => void;
};

/** An application on the board. Drag it, or use its button, to change status. */
export function BoardCard({
  card,
  isDragged,
  onDragStart,
  onDragEnd,
  onMove,
}: BoardCardProps) {
  // Undefined until the button is first used.
  const [choosing, setChoosing] = useState<boolean>();
  const titleId = `card-${card.id}`;
  const buttonId = getMoveButtonId(card.id);

  return (
    <li
      draggable={!choosing}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        // Firefox only drags something that has data.
        event.dataTransfer.setData("text/plain", card.jobTitle);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      data-dragged={isDragged || undefined}
      className="flex flex-col items-start gap-1 rounded-md border border-zinc-300 bg-background p-2 text-sm [overflow-wrap:anywhere] data-dragged:opacity-50 dark:border-zinc-700 [&[draggable=true]]:cursor-grab"
    >
      <Link
        id={titleId}
        href={`/applications/${card.id}`}
        // Otherwise the browser drags the link instead of the card.
        draggable={false}
        className="font-medium underline-offset-4 hover:underline"
      >
        {card.jobTitle}
      </Link>
      <p className="text-zinc-600 dark:text-zinc-400">{card.companyName}</p>
      {card.appliedOn && (
        <p className="text-zinc-600 dark:text-zinc-400">
          Applied {card.appliedOn}
        </p>
      )}
      {choosing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const status = new FormData(event.currentTarget).get("status");
            setChoosing(false);
            if (status !== card.status) onMove(status as ApplicationStatus);
          }}
          className="flex w-full flex-col gap-2 pt-1"
        >
          <SelectField
            label="New status"
            name="status"
            id={`status-${card.id}`}
            aria-describedby={titleId}
            defaultValue={card.status}
            autoFocus
          >
            <Options labels={STATUS_LABELS} />
          </SelectField>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass}>
              Move
            </button>
            <button
              type="button"
              onClick={() => setChoosing(false)}
              className={buttonClass}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          id={buttonId}
          type="button"
          // Takes the focus back from the form.
          autoFocus={choosing === false}
          aria-describedby={titleId}
          onClick={() => setChoosing(true)}
          className="py-1 underline"
        >
          Change status
        </button>
      )}
    </li>
  );
}
