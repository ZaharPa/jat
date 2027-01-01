"use client";

import Link from "next/link";
import { useState } from "react";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import type { NextActivity } from "@/lib/applications/next-activity";
import { NextPill } from "./next-pill";
import { Options } from "./options";
import { SelectField } from "./select-field";

export type Card = {
  id: string;
  jobTitle: string;
  companyName: string;
  status: ApplicationStatus;
  /** Ready to show. */
  appliedOn: string | null;
  next?: NextActivity;
};

export const getMoveButtonId = (cardId: string) => `move-${cardId}`;

type BoardCardProps = {
  card: Card;
  timezone: string | null | undefined;
  isDragged: boolean;
  /** It was just moved here. */
  isLanding: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: ApplicationStatus) => void;
};

/** Shows a tilted copy of the card under the pointer while it is dragged. */
function tiltDragImage(event: React.DragEvent<HTMLElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = event.currentTarget;
  const { left, top, width } = card.getBoundingClientRect();

  // Turned inside a frame, because browsers ignore the image's own rotation.
  const frame = document.createElement("div");
  frame.ariaHidden = "true";
  frame.style.cssText = `position:fixed;top:0;left:-9999px;width:${width + 48}px;padding:24px`;
  const copy = card.cloneNode(true) as HTMLElement;
  // Two elements with one ID would confuse labels and the keyboard's focus.
  for (const element of copy.querySelectorAll("[id]")) {
    element.removeAttribute("id");
  }
  copy.style.cssText =
    "rotate:-4deg;list-style:none;border:3px solid var(--line);border-radius:12px;animation:none";
  frame.append(copy);
  document.body.append(frame);
  event.dataTransfer.setDragImage(
    frame,
    event.clientX - left + 24,
    event.clientY - top + 24,
  );
  // The browser takes its picture right after this event.
  setTimeout(() => frame.remove());
}

/** An application on the board. Drag it, or use its button, to change status. */
export function BoardCard({
  card,
  timezone,
  isDragged,
  isLanding,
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
        tiltDragImage(event);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      data-dragged={isDragged || undefined}
      className={`flex flex-col items-start gap-0.5 bg-paper px-3.5 py-3 [overflow-wrap:anywhere] data-dragged:opacity-50 [&[draggable=true]]:cursor-grab ${isLanding ? "card-landing" : ""}`}
    >
      <Link
        id={titleId}
        href={`/applications/${card.id}`}
        // Otherwise the browser drags the link instead of the card.
        draggable={false}
        className="item-title hover:underline"
      >
        {card.jobTitle}
      </Link>
      <p>{card.companyName}</p>
      {card.appliedOn && (
        <p className="text-sm text-muted">Applied {card.appliedOn}</p>
      )}
      {card.next && (
        <p className="pt-1">
          <NextPill next={card.next} timezone={timezone} />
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
            <button type="submit" className="btn">
              Move
            </button>
            <button
              type="button"
              onClick={() => setChoosing(false)}
              className="btn"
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
          className="action"
        >
          Change status
        </button>
      )}
    </li>
  );
}
