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

type Move = { card: Card; status: ApplicationStatus };
type Question = Move & {
  asksForDate: NonNullable<StatusFormState["asksForDate"]>;
  error?: string;
};

const STATUSES = Object.keys(STATUS_LABELS) as ApplicationStatus[];

const getName = (card: Card) => `${card.jobTitle} at ${card.companyName}`;

/** The current applications in a column for each status. */
export function ApplicationBoard({ cards }: { cards: Card[] }) {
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
  const [result, setResult] = useState<{ message?: string; error?: string }>({});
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

    startTransition(async () => {
      showMoved({ card, status });
      try {
        const saved = await saveStatus(card.id, {}, formData);
        const { asksForDate, error, message } = saved;
        if (asksForDate) {
          const question = { card, status, asksForDate, error };
          setQuestions((current) =>
            current.some((asked) => asked.card.id === card.id)
              ? current.map((asked) =>
                  asked.card.id === card.id ? question : asked,
                )
              : [...current, question],
          );
          return;
        }
        if (answer) closeQuestion(card.id);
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
    <div data-full-width className="flex flex-col gap-3">
      {/* Keeps its height, so the board does not jump when a message appears. */}
      <div className="mx-auto min-h-5 w-full max-w-[61rem] text-sm">
        <p role="status">{result.message}</p>
        <p
          ref={errorText}
          role="alert"
          className="text-red-700 empty:hidden dark:text-red-400"
        >
          {result.error}
        </p>
      </div>
      {/* Scrolls by itself, so the headings and both scrollbars stay in reach. */}
      <div className="max-h-[80dvh] overflow-auto">
        <div className="grid min-h-60 auto-cols-[minmax(11rem,1fr)] grid-flow-col gap-3">
          {STATUSES.map((status) => {
            const column = shownCards.filter((card) => card.status === status);
            const headingId = `column-${status}`;
            const accepts = dragged !== undefined && dragged.status !== status;
            return (
              <section
                key={status}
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
                className="flex flex-col rounded-md border border-transparent bg-zinc-100 data-target:border-foreground data-target:bg-zinc-200 dark:bg-zinc-900 dark:data-target:bg-zinc-800"
              >
                <h2
                  id={headingId}
                  className="sticky top-0 z-10 flex justify-between gap-2 rounded-t-md bg-inherit px-3 py-2 text-sm font-medium"
                >
                  {STATUS_LABELS[status]}{" "}
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {column.length}
                  </span>
                </h2>
                <ul className="flex flex-col gap-2 px-2 pb-2">
                  {column.map((card) => (
                    <BoardCard
                      key={card.id}
                      card={card}
                      isDragged={dragged?.id === card.id}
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
