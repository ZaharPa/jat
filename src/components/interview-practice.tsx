"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { removePracticeSet, writePracticeQuestions } from "@/lib/practice/actions";
import type { PracticeSet } from "@/lib/practice/practice-sets";
import { PRACTICE_TYPE_LABELS, PRACTICE_TYPES, type PracticeType } from "@/lib/practice/types";
import { ConfirmDelete } from "./confirm-delete";
import { DateTime } from "./date-time";
import { SelectField } from "./select-field";

const buttonClass =
  "rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium aria-disabled:opacity-60 dark:border-zinc-600";

type InterviewPracticeProps = {
  applicationId: string;
  sets: PracticeSet[];
  firstType: PracticeType;
  /** The outside service that writes questions. Without one, none can be added. */
  aiService?: string;
  /** What is saved about the job: all of it is sent, only its start, or nothing. */
  jobText: "whole" | "shortened" | "missing";
  timezone: string | null | undefined;
  /** Leaves out the controls for changing anything. */
  readOnly: boolean;
};

/** Practice questions for the chosen type of interview, and a way to get them. */
export function InterviewPractice({
  applicationId,
  sets,
  firstType,
  aiService,
  jobText,
  timezone,
  readOnly,
}: InterviewPracticeProps) {
  const [type, setType] = useState(firstType);
  const [isAsking, setIsAsking] = useState(false);
  const [wasAsked, setWasAsked] = useState(false);
  const [error, setError] = useState<string>();
  const [savedCount, setSavedCount] = useState(0);
  const [pending, startTransition] = useTransition();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);

  const set = sets.find((set) => set.type === type);
  const canWrite = !readOnly && aiService !== undefined;
  const types = canWrite
    ? PRACTICE_TYPES
    : PRACTICE_TYPES.filter((type) => sets.some((set) => set.type === type));

  // The questions appear below the button, where they can be out of sight.
  useEffect(() => {
    if (savedCount > 0) box.current?.scrollIntoView({ block: "start" });
  }, [savedCount]);

  function write() {
    if (pending) return;
    setIsAsking(false);
    setError(undefined);
    startTransition(async () => {
      const result = await writePracticeQuestions(applicationId, type);
      if (result.error) setError(result.error);
      else setSavedCount((count) => count + 1);
    });
  }

  return (
    // The margin keeps the heading above in view after scrolling here.
    <div ref={box} className="flex scroll-mt-14 flex-col gap-4">
      <div className="max-w-lg">
        <SelectField
          label="Type of interview"
          id={`${id}type`}
          name="practiceType"
          // Otherwise the answer could seem to be for another type.
          disabled={pending}
          value={type}
          onChange={(event) => {
            setType(event.target.value as PracticeType);
            setIsAsking(false);
            setWasAsked(false);
            setError(undefined);
            setSavedCount(0);
          }}
        >
          {types.map((type) => (
            <option key={type} value={type}>
              {PRACTICE_TYPE_LABELS[type]}
              {canWrite && sets.some((set) => set.type === type) && " (saved)"}
            </option>
          ))}
        </SelectField>
      </div>

      {canWrite && jobText === "missing" && (
        <p className="max-w-lg text-sm">
          To get practice questions, first{" "}
          <Link href={`/applications/${applicationId}/edit`} className="underline">
            add the job description, main responsibilities or main requirements
          </Link>
          .
        </p>
      )}
      {canWrite && jobText !== "missing" && (
        <div className="flex max-w-lg flex-col gap-3">
          <p id={`${id}hint`} className="text-sm text-zinc-600 dark:text-zinc-400">
            JAT sends the type of interview, job title, main responsibilities, main
            requirements and job description to {aiService}, an outside AI service, and nothing else
            about you.
            {jobText === "shortened" &&
              " The job description is too long, so only its start is sent."}
          </p>
          {isAsking && set ? (
            <>
              <p role="alert" className="text-sm">
                Replace these {set.questions.length} questions with new ones? This
                cannot be undone.
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={write} className={buttonClass}>
                  Replace
                </button>
                <button
                  type="button"
                  // Focus moves here, so a second press of Enter replaces nothing.
                  autoFocus
                  onClick={() => setIsAsking(false)}
                  className={buttonClass}
                >
                  Keep
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                // Not disabled, because that would take the keyboard's focus away.
                aria-disabled={pending}
                aria-describedby={`${id}hint`}
                // Keyboard users continue from here when the question closes.
                autoFocus={wasAsked}
                onClick={() => {
                  if (pending) return;
                  if (!set) return write();
                  setIsAsking(true);
                  setWasAsked(true);
                }}
                className={buttonClass}
              >
                {set ? "New questions" : "Get practice questions"}
              </button>
              <p role="status" className="text-sm empty:hidden">
                {pending
                  ? "Writing questions. Up to 30 seconds."
                  : set && savedCount > 0 && !error && "Questions saved."}
              </p>
            </div>
          )}
          <p
            role="alert"
            className="text-sm text-red-700 empty:hidden dark:text-red-400"
          >
            {error}
          </p>
        </div>
      )}

      {set && (
        <>
          <p id={`${id}about`} className="text-sm text-zinc-600 dark:text-zinc-400">
            Written by AI on <DateTime date={set.createdAt} timezone={timezone} />.
            The advice can be wrong. Open a question to see what a good answer
            covers.
          </p>
          <ol
            // Closes the questions when others take their place.
            key={set.id}
            aria-describedby={`${id}about`}
            className="divide-y divide-zinc-300 border-y border-zinc-300 [overflow-wrap:anywhere] dark:divide-zinc-700 dark:border-zinc-700"
          >
            {set.questions.map(({ question, answerTips, quote }) => (
              <li key={question}>
                <details>
                  <summary className="cursor-pointer py-3 font-medium">
                    {question}
                  </summary>
                  <div className="flex flex-col gap-2 pb-3 pl-4">
                    <p>{answerTips}</p>
                    {quote && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        Based on “{quote}”
                      </p>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ol>
          {!readOnly && (
            <ConfirmDelete
              key={`delete-${set.id}`}
              label="Delete questions"
              question={`Delete the ${set.questions.length} questions for this type of interview? This cannot be undone.`}
              action={removePracticeSet.bind(null, set.id)}
            />
          )}
        </>
      )}
    </div>
  );
}
