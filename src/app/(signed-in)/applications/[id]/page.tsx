import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveButton } from "@/components/archive-button";
import { AddAssessment } from "@/components/assessment-form";
import { AssessmentItem } from "@/components/assessment-item";
import { ConfirmDelete } from "@/components/confirm-delete";
import { DateTime } from "@/components/date-time";
import { AddInterview } from "@/components/interview-form";
import { InterviewItem } from "@/components/interview-item";
import { InterviewPractice } from "@/components/interview-practice";
import { LinkContact } from "@/components/contact-link-form";
import { LinkedContact } from "@/components/linked-contact";
import { AddNote } from "@/components/note-form";
import { NoteItem } from "@/components/note-item";
import { NoteSortSelect } from "@/components/note-sort-select";
import { PastEventForm } from "@/components/past-event-form";
import { AddReminder } from "@/components/reminder-form";
import { ReminderItem } from "@/components/reminder-item";
import { StatusForm } from "@/components/status-form";
import { StatusHistory } from "@/components/status-history";
import { AI_SERVICE_NAME, isAiEnabled } from "@/lib/ai/ai";
import { removeApplication } from "@/lib/applications/actions";
import {
  DEFAULT_QUERY,
  getApplicationsHref,
} from "@/lib/applications/application-query";
import { getApplication } from "@/lib/applications/applications";
import {
  EMPLOYMENT_TYPE_LABELS,
  STATUS_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "@/lib/applications/options";
import { formatSalary } from "@/lib/applications/salary";
import { listStatusHistory } from "@/lib/applications/status-history";
import { listAssessments } from "@/lib/assessments/assessments";
import { requireUser } from "@/lib/auth/session";
import { listLinkedContacts } from "@/lib/contacts/contact-links";
import { listContacts } from "@/lib/contacts/contacts";
import { listInterviews } from "@/lib/interviews/interviews";
import { parseNoteSort } from "@/lib/notes/note-input";
import { listNotes } from "@/lib/notes/notes";
import { listPracticeSets } from "@/lib/practice/practice-sets";
import { getJobText } from "@/lib/practice/prompt";
import { chooseFirstType } from "@/lib/practice/types";
import { listApplicationReminders } from "@/lib/reminders/reminders";
import { REMINDER_SECTIONS } from "@/lib/reminders/sections";
import { formatDateOnly } from "@/lib/time/format";

export const metadata: Metadata = { title: "Application | JAT" };

export default async function ApplicationPage({
  params,
  searchParams,
}: PageProps<"/applications/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const application = await getApplication(user.id, id);
  if (!application) notFound();
  const noteSort = parseNoteSort((await searchParams).notes);
  const [
    history,
    interviews,
    practiceSets,
    assessments,
    reminderSections,
    notes,
    linkedContacts,
    allContacts,
  ] = await Promise.all([
    listStatusHistory(user.id, application.id),
    listInterviews(user.id, application.id),
    listPracticeSets(user.id, application.id),
    listAssessments(user.id, application.id),
    listApplicationReminders(user.id, application.id),
    listNotes(user.id, application.id, noteSort),
    listLinkedContacts(user.id, application.id),
    listContacts(user.id),
  ]);
  const reminders = REMINDER_SECTIONS.flatMap((section) =>
    reminderSections[section].map((reminder) => ({ reminder, section })),
  );
  const linkedIds = new Set(linkedContacts.map((contact) => contact.id));

  const { appliedOn, workArrangement, employmentType, jobUrl, jobDescription } =
    application;
  const { archivedAt } = application;
  const isArchived = archivedAt !== null;
  const canPractice = isAiEnabled() && !isArchived;
  const jobText = getJobText(application);

  return (
    <>
      <Link
        href={getApplicationsHref({
          ...DEFAULT_QUERY,
          show: isArchived ? "archived" : "current",
        })}
        className="self-start text-sm underline"
      >
        {isArchived ? "Archived applications" : "All applications"}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col items-start gap-2 [overflow-wrap:anywhere]">
          <h1 className="text-2xl font-semibold tracking-tight">
            {application.jobTitle}
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            {application.company.name}
          </p>
          <p className="rounded-full border border-current px-2 py-0.5 text-sm">
            {STATUS_LABELS[application.status]}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {!isArchived && (
            <Link
              href={`/applications/${application.id}/edit`}
              className="rounded-md border border-transparent bg-foreground px-4 py-2 font-medium text-background"
            >
              Edit
            </Link>
          )}
          <ArchiveButton
            applicationId={application.id}
            isArchived={isArchived}
          />
        </div>
      </div>

      <p
        role="status"
        className="rounded-md border border-zinc-400 px-3 py-3 text-sm empty:hidden dark:border-zinc-600"
      >
        {archivedAt && (
          <>
            Archived <DateTime date={archivedAt} timezone={user.timezone} />.
            Restore this application to change it.
          </>
        )}
      </p>

      {!isArchived && (
        // The edit page links here.
        <div id="change-status">
          <StatusForm
            applicationId={application.id}
            status={application.status}
          />
        </div>
      )}

      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Detail label="Application date">
          {appliedOn && formatDateOnly(appliedOn)}
        </Detail>
        <Detail label="Location">{application.location}</Detail>
        <Detail label="Work arrangement">
          {workArrangement && WORK_ARRANGEMENT_LABELS[workArrangement]}
        </Detail>
        <Detail label="Employment type">
          {employmentType && EMPLOYMENT_TYPE_LABELS[employmentType]}
        </Detail>
        <Detail label="Salary">{formatSalary(application)}</Detail>
        <Detail label="Job link">
          {jobUrl && (
            <a
              href={jobUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {jobUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
          )}
        </Detail>
        <Detail label="Main responsibilities" wide>
          {application.responsibilities}
        </Detail>
        <Detail label="Main requirements" wide>
          {application.requirements}
        </Detail>
        <Detail label="Job description" wide>
          {jobDescription}
        </Detail>
      </dl>

      <section aria-labelledby="interviews" className="flex flex-col gap-4">
        <h2 id="interviews" className="text-lg font-semibold tracking-tight">
          Interviews
        </h2>
        {!isArchived && (
          <AddInterview
            applicationId={application.id}
            status={application.status}
            timezone={user.timezone}
          />
        )}
        {interviews.length > 0 ? (
          <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
            {interviews.map((interview) => (
              <InterviewItem
                key={interview.id}
                interview={interview}
                timezone={user.timezone}
                readOnly={isArchived}
              />
            ))}
          </ul>
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">No interviews yet.</p>
        )}
      </section>

      {(canPractice || practiceSets.length > 0) && (
        <section aria-labelledby="practice" className="flex flex-col gap-4">
          <h2 id="practice" className="text-lg font-semibold tracking-tight">
            Interview preparation
          </h2>
          <InterviewPractice
            // Starts again when the application is archived or restored.
            key={String(isArchived)}
            applicationId={application.id}
            sets={practiceSets}
            firstType={chooseFirstType(
              interviews,
              practiceSets.map(({ type }) => type),
              !canPractice,
            )}
            aiService={canPractice ? AI_SERVICE_NAME : undefined}
            jobText={
              !jobText ? "missing" : jobText.isShortened ? "shortened" : "whole"
            }
            timezone={user.timezone}
            readOnly={isArchived}
          />
        </section>
      )}

      <section aria-labelledby="assessments" className="flex flex-col gap-4">
        <h2 id="assessments" className="text-lg font-semibold tracking-tight">
          Assessments
        </h2>
        {!isArchived && (
          <AddAssessment
            applicationId={application.id}
            timezone={user.timezone}
          />
        )}
        {assessments.length > 0 ? (
          <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
            {assessments.map((assessment) => (
              <AssessmentItem
                key={assessment.id}
                assessment={assessment}
                timezone={user.timezone}
                readOnly={isArchived}
              />
            ))}
          </ul>
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">
            No assessments yet.
          </p>
        )}
      </section>

      <section aria-labelledby="reminders" className="flex flex-col gap-4">
        <h2 id="reminders" className="text-lg font-semibold tracking-tight">
          Reminders
        </h2>
        {!isArchived && (
          <AddReminder
            applicationId={application.id}
            timezone={user.timezone}
          />
        )}
        {reminders.length > 0 ? (
          <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
            {reminders.map(({ reminder, section }) => (
              <ReminderItem
                key={reminder.id}
                reminder={reminder}
                section={section}
                timezone={user.timezone}
                readOnly={isArchived}
              />
            ))}
          </ul>
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">No reminders yet.</p>
        )}
      </section>

      <section aria-labelledby="contacts" className="flex flex-col gap-4">
        <h2 id="contacts" className="text-lg font-semibold tracking-tight">
          Contacts
        </h2>
        {!isArchived && (
          <LinkContact
            applicationId={application.id}
            options={allContacts
              .filter(({ id }) => !linkedIds.has(id))
              .map(({ id, name, company, email }) => {
                // Tells apart contacts with the same name.
                const detail = company?.name ?? email;
                return { id, label: detail ? `${name} (${detail})` : name };
              })}
            hasContacts={allContacts.length > 0}
          />
        )}
        {linkedContacts.length > 0 ? (
          <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
            {linkedContacts.map((contact) => (
              <LinkedContact
                key={contact.id}
                applicationId={application.id}
                contact={contact}
                readOnly={isArchived}
              />
            ))}
          </ul>
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">
            No contacts linked yet.
          </p>
        )}
      </section>

      <section aria-labelledby="notes" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="notes" className="text-lg font-semibold tracking-tight">
            Notes
          </h2>
          {notes.length > 1 && <NoteSortSelect sort={noteSort} />}
        </div>
        {!isArchived && <AddNote applicationId={application.id} />}
        {notes.length > 0 ? (
          <ul className="divide-y divide-zinc-300 border-y border-zinc-300 dark:divide-zinc-700 dark:border-zinc-700">
            {notes.map((note) => (
              <NoteItem
                key={note.id}
                note={note}
                timezone={user.timezone}
                readOnly={isArchived}
              />
            ))}
          </ul>
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">No notes yet.</p>
        )}
      </section>

      <section aria-labelledby="history" className="flex flex-col gap-4">
        <h2 id="history" className="text-lg font-semibold tracking-tight">
          Status history
        </h2>
        {!isArchived && (
          <PastEventForm
            applicationId={application.id}
            timezone={user.timezone}
          />
        )}
        <StatusHistory
          entries={history}
          timezone={user.timezone}
          readOnly={isArchived}
        />
      </section>

      <ConfirmDelete
        label="Delete application"
        question={`Delete “${application.jobTitle}” at ${application.company.name} with its interviews, practice questions, assessments, reminders, notes, links to contacts and status history? This cannot be undone. The company and contacts stay.${isArchived ? "" : " To keep a record, archive it instead."}`}
        action={removeApplication.bind(null, application.id, isArchived)}
      />
    </>
  );
}

type DetailProps = {
  label: string;
  /** Takes the whole row. */
  wide?: boolean;
  children: React.ReactNode;
};

function Detail({ label, wide = false, children }: DetailProps) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-sm text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {children ?? (
          <span className="text-zinc-600 dark:text-zinc-400">Not set</span>
        )}
      </dd>
    </div>
  );
}
