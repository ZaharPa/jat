"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { removeJobAnalysis, summarizeJob } from "@/lib/job-analysis/actions";
import { ConfirmDelete } from "./confirm-delete";
import { DateTime } from "./date-time";

type JobAnalysisProps = {
  applicationId: string;
  analysis: {
    summary: string;
    requirements: string[];
    createdAt: Date;
    isOutdated: boolean;
  } | null;
  /** Says what is sent where. Without it, a summary cannot be made now. */
  disclosure?: string;
  /** Why a summary cannot be made, if the user can do something about it. */
  obstacle?: string;
  timezone: string | null | undefined;
  /** Leaves out the controls for changing it. */
  readOnly: boolean;
};

/** The AI's summary of the job description, with controls to make or delete it. */
export function JobAnalysis({
  applicationId,
  analysis,
  disclosure,
  obstacle,
  timezone,
  readOnly,
}: JobAnalysisProps) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const result = useRef<HTMLDivElement>(null);

  // A new summary can be below the edge of the window, so bring it into view.
  const madeAt = analysis?.createdAt.getTime();
  const shown = useRef(madeAt);
  useEffect(() => {
    if (madeAt && madeAt !== shown.current) {
      result.current?.scrollIntoView({ block: "nearest" });
    }
    shown.current = madeAt;
  }, [madeAt]);

  const mutedClass = "text-sm text-zinc-600 dark:text-zinc-400";

  return (
    <>
      {!readOnly && obstacle && <p className={mutedClass}>{obstacle}</p>}
      {!readOnly && disclosure && (
        <div className="flex max-w-lg flex-col items-start gap-2">
          <p id="ai-disclosure" className={mutedClass}>
            {disclosure}
          </p>
          <button
            type="button"
            aria-describedby="ai-disclosure"
            // Not disabled, because that would take the keyboard's focus away.
            aria-disabled={pending}
            onClick={() => {
              if (pending) return;
              setError(undefined);
              startTransition(async () => {
                setError((await summarizeJob(applicationId)).error);
              });
            }}
            className="rounded-md border border-zinc-400 px-3 py-1 text-sm font-medium aria-disabled:opacity-60 dark:border-zinc-600"
          >
            {analysis ? "Summarize again" : "Summarize with AI"}
          </button>
          <p role="status" className="text-sm empty:hidden">
            {pending && "Summarizing. This can take up to 30 seconds."}
          </p>
          <p
            role="alert"
            className="text-sm text-red-700 empty:hidden dark:text-red-400"
          >
            {error}
          </p>
        </div>
      )}

      {analysis && (
        <div
          ref={result}
          className="flex flex-col gap-3 border-y border-zinc-300 py-3 [overflow-wrap:anywhere] dark:border-zinc-700"
        >
          {analysis.isOutdated && (
            <p className="text-sm font-medium">
              The job description has changed since this summary was made.
            </p>
          )}
          <p className="whitespace-pre-wrap">{analysis.summary}</p>
          {analysis.requirements.length > 0 && (
            <>
              <h3 className="font-medium">Main requirements</h3>
              <ul className="list-disc pl-5">
                {analysis.requirements.map((requirement, index) => (
                  <li key={index}>{requirement}</li>
                ))}
              </ul>
            </>
          )}
          <p className={mutedClass}>
            Written by AI,{" "}
            <DateTime date={analysis.createdAt} timezone={timezone} />. It can
            be wrong, so check the job description.
          </p>
          {!readOnly && (
            <ConfirmDelete
              label="Delete summary"
              question="Delete this summary? This cannot be undone. The job description stays."
              action={removeJobAnalysis.bind(null, applicationId)}
            />
          )}
        </div>
      )}
    </>
  );
}
