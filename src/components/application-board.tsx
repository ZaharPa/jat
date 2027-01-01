"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/options";
import {
  saveStatus,
  type StatusFormState,
} from "@/lib/applications/status-actions";
import { useBrowserTimezone } from "@/lib/time/use-browser-timezone";
import { BoardCard, getMoveButtonId, type Card } from "./board-card";
import { BoardDateDialog } from "./board-date-dialog";
import { throwConfetti } from "./confetti";
import { STATUS_TONES } from "./tones";

type Move = { card: Card; status: ApplicationStatus };
type Question = Move & {
  asksForDate: NonNullable<StatusFormState["asksForDate"]>;
  error?: string;
};

const STATUSES = Object.keys(STATUS_LABELS) as ApplicationStatus[];

const getName = (card: Card) => `${card.jobTitle} at ${card.companyName}`;

type ApplicationBoardProps = {
  cards: Card[];
  timezone: string | null | undefined;
};

/** The current applications in a folder for each status. */
export function ApplicationBoard({ cards, timezone }: ApplicationBoardProps) {
  const router = useRouter();
  const browserTimezone = useBrowserTimezone();
  const [pending, startTransition] = useTransition();
  // Shows a moved card in its new column while saving. If the status was not
  // saved, the card returns by itself.
  const [shownCards, showMoved] = useOptimistic(
    cards,
    (current, { card, status }: Move) => [
      { ...card, status },
      ...current.filter(({ id }) => id !== card.id),
    ],
  );
  const [dragged, setDragged] = useState<Card>();
  const [target, setTarget] = useState<ApplicationStatus>();
  // A second card can be moved before JAT asks about the first.
  const [questions, setQuestions] = useState<Question[]>([]);
  const [result, setResult] = useState<{ message?: string; error?: string }>(
    {},
  );
  // The card that bounces when it appears in its new column.
  const [landingId, setLandingId] = useState<string>();
  const columns = useRef<
    Partial<Record<ApplicationStatus, HTMLElement | null>>
  >({});
  const errorText = useRef<HTMLParagraphElement>(null);
  const focusCardId = useRef<string>(undefined);

  // A card in another column is a new element, so the keyboard's focus is lost.
  useEffect(() => {
    if (!focusCardId.current || questions.length > 0) return;
    const { activeElement } = document;
    if (!activeElement || activeElement === document.body) {
      document.getElementById(getMoveButtonId(focusCardId.current))?.focus();
    }
    if (!pending) focusCardId.current = undefined;
  }, [shownCards, questions, pending]);

  useEffect(() => {
    if (result.error) errorText.current?.scrollIntoView({ block: "nearest" });
  }, [result]);

  function closeQuestion(id: string) {
    focusCardId.current = id;
    setQuestions((current) => current.filter(({ card }) => card.id !== id));
  }

  function move({ card, status }: Move, answer?: FormData) {
    const formData = answer ?? new FormData();
    formData.set("status", status);
    formData.set("browserTimezone", browserTimezone ?? "");
    setResult({});
    setLandingId(card.id);

    startTransition(async () => {
      showMoved({ card, status });
      try {
        const saved = await saveStatus(card.id, {}, formData);
        const { asksForDate, error, message } = saved;
        if (asksForDate) {
          const question = { card, status, asksForDate, error };
          // In a transition, so that the dialog opens once saving has ended.
          // Before that, it would ignore the Escape key.
          startTransition(() =>
            setQuestions((current) =>
              current.some((asked) => asked.card.id === card.id)
                ? current.map((asked) =>
                    asked.card.id === card.id ? question : asked,
                  )
                : [...current, question],
            ),
          );
          return;
        }
        if (answer) closeQuestion(card.id);
        const column = columns.current[status];
        if (!error && status === "OFFER" && column) throwConfetti(column);
        setResult(
          error
            ? { error: `${getName(card)}: ${error}` }
            : { message: `${getName(card)}: ${message}` },
        );
        // The board is out of date, for example after archiving in another tab.
        if (error) router.refresh();
      } catch (failure) {
        // Next.js uses errors to open the sign-in page after a session ends.
        unstable_rethrow(failure);
        if (answer) closeQuestion(card.id);
        setResult({
          error: `${getName(card)}: Not saved. Check your connection and try again.`,
        });
      }
    });
  }

  function endDrag() {
    setDragged(undefined);
    setTarget(undefined);
  }

  const question = questions[0];

  return (
    // The layout gives this page the window's full width, to fit more columns.
    <div data-full-width className="-mt-3 flex flex-col gap-2">
      {/* Keeps its height, so the board does not jump when a message appears. */}
      <div className="min-h-6 font-medium">
        <p role="status">{result.message}</p>
        <p
          ref={errorText}
          role="alert"
          className="scroll-my-3 font-medium text-error empty:hidden"
        >
          {result.error}
        </p>
      </div>
      {/* Scrolls by itself, so the headings and both scrollbars stay in reach.
          Its changing height must not scroll the page past the message above. */}
      <div className="[overflow-anchor:none] sm:max-h-[80dvh] sm:overflow-auto">
        <div className="flex gap-3 max-sm:flex-col sm:min-h-60 sm:w-max sm:min-w-full">
          {STATUSES.map((status) => {
            const column = shownCards.filter((card) => card.status === status);
            const headingId = `column-${status}`;
            const isEmpty = column.length === 0;
            const accepts = dragged !== undefined && dragged.status !== status;
            return (
              <section
                key={status}
                ref={(element) => {
                  columns.current[status] = element;
                }}
                aria-labelledby={headingId}
                onDragOver={(event) => {
                  if (!accepts) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (target !== status) setTarget(status);
                }}
                onDragLeave={(event) => {
                  const entered = event.relatedTarget as Node | null;
                  if (!event.currentTarget.contains(entered)) {
                    setTarget((current) =>
                      current === status ? undefined : current,
                    );
                  }
                }}
                onDrop={(event) => {
                  if (!accepts) return;
                  event.preventDefault();
                  endDrag();
                  move({ card: dragged, status });
                }}
                data-target={(accepts && target === status) || undefined}
                data-tone={STATUS_TONES[status]}
                // It takes a card anywhere, also below the folder.
                className={`drop-area ${isEmpty ? "sm:w-14" : "folder sm:w-46 sm:flex-1"}`}
              >
                <div
                  className={
                    isEmpty
                      ? "slab slab-small sm:min-h-52"
                      : "folder-head top-0 z-10 sm:sticky"
                  }
                >
                  <h2
                    id={headingId}
                    className={
                      isEmpty
                        ? "tone-text flex gap-2.5 px-3.5 py-2 text-lg font-extrabold sm:flex-row-reverse sm:items-center sm:justify-end sm:py-3.5 sm:[writing-mode:vertical-rl]"
                        : "tab folder-tab"
                    }
                  >
                    {STATUS_LABELS[status]}{" "}
                    <span className="font-black sm:[writing-mode:horizontal-tb]">
                      {column.length}
                    </span>
                  </h2>
                </div>
                <ul
                  className={
                    isEmpty ? undefined : "folder-body rows sm:*:min-w-44.5"
                  }
                >
                  {column.map((card) => (
                    <BoardCard
                      key={card.id}
                      card={card}
                      timezone={timezone}
                      isDragged={dragged?.id === card.id}
                      isLanding={landingId === card.id}
                      onDragStart={() => setDragged(card)}
                      onDragEnd={endDrag}
                      onMove={(newStatus) => {
                        focusCardId.current = card.id;
                        move({ card, status: newStatus });
                      }}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      {question && (
        <BoardDateDialog
          key={question.card.id}
          title={`Move ${getName(question.card)} to ${STATUS_LABELS[question.status]}`}
          suggestedDate={question.asksForDate.suggestedDate}
          error={question.error}
          pending={pending}
          onSave={(answer) => move(question, answer)}
          onCancel={() => closeQuestion(question.card.id)}
        />
      )}
    </div>
  );
}
