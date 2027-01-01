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
import { Folder } from "@/components/folder";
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
import { STATUS_TONES } from "@/components/tones";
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Link
          href={getApplicationsHref({
            ...DEFAULT_QUERY,
            show: isArchived ? "archived" : "current",
          })}
          className="action flex items-center"
        >
          {isArchived ? "Archived applications" : "All applications"}
        </Link>
        <div className="flex flex-wrap items-start gap-3">
          {!isArchived && (
            <Link href={`/applications/${application.id}/edit`} className="btn">
              Edit
            </Link>
          )}
          <ArchiveButton
            applicationId={application.id}
            isArchived={isArchived}
          />
        </div>
      </div>

      <div
        data-tone={STATUS_TONES[application.status]}
        className="slab slab-raised flex flex-wrap items-end justify-between gap-x-10 gap-y-5 px-5 py-5 sm:px-7 sm:py-6"
      >
        <div className="flex min-w-0 flex-1 basis-64 flex-col items-start gap-2 [overflow-wrap:anywhere]">
          <h1 className="page-title sm:text-5xl!">{application.jobTitle}</h1>
          <p className="text-xl font-semibold">{application.company.name}</p>
          {/* Otherwise the form beside it shows the status. */}
          {isArchived && (
            <p className="tag mt-1">{STATUS_LABELS[application.status]}</p>
          )}
        </div>
        {!isArchived && (
          // The edit page links here.
          <div id="change-status" className="max-w-full basis-96">
            <StatusForm
              applicationId={application.id}
              status={application.status}
            />
          </div>
        )}
      </div>

      <p role="status" className="box row font-medium empty:hidden">
        {archivedAt && (
          <>
            Archived <DateTime date={archivedAt} timezone={user.timezone} />.
            Restore this application to change it.
          </>
        )}
      </p>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="interviews" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="interviews" className="heading">
                Interviews
              </h2>
              {!isArchived && (
                <AddInterview
                  applicationId={application.id}
                  status={application.status}
                  timezone={user.timezone}
                />
              )}
            </div>
            {interviews.length > 0 ? (
              <ul className="box rows">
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
              <p className="text-muted">No interviews yet.</p>
            )}
          </section>

          {(canPractice || practiceSets.length > 0) && (
            <section aria-labelledby="practice" className="flex flex-col gap-4">
              <h2 id="practice" className="heading">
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
                  !jobText
                    ? "missing"
                    : jobText.isShortened
                      ? "shortened"
                      : "whole"
                }
                timezone={user.timezone}
                readOnly={isArchived}
              />
            </section>
          )}

          <section
            aria-labelledby="assessments"
            className="flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="assessments" className="heading">
                Assessments
              </h2>
              {!isArchived && (
                <AddAssessment
                  applicationId={application.id}
                  timezone={user.timezone}
                />
              )}
            </div>
            {assessments.length > 0 ? (
              <ul className="box rows">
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
              <p className="text-muted">No assessments yet.</p>
            )}
          </section>

          <section aria-labelledby="notes" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="notes" className="heading">
                Notes
              </h2>
              {!isArchived && <AddNote applicationId={application.id} />}
            </div>
            {notes.length > 1 && (
              <div className="self-start">
                <NoteSortSelect sort={noteSort} />
              </div>
            )}
            {notes.length > 0 ? (
              <ul className="box rows">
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
              <p className="text-muted">No notes yet.</p>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <Folder tone="blue" headingId="details" heading="Details">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 p-[1.1rem]">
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
              <Detail label="Salary" wide>
                {formatSalary(application)}
              </Detail>
              <Detail label="Job link" wide>
                {jobUrl && (
                  <a
                    href={jobUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="link"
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
          </Folder>

          <Folder
            tone="red"
            headingId="reminders"
            heading="Reminders"
            count={reminders.length}
          >
            {reminders.length > 0 ? (
              <ul className="rows">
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
              <p className="row text-muted">No reminders yet.</p>
            )}
            {!isArchived && (
              <div className="row">
                <AddReminder
                  applicationId={application.id}
                  timezone={user.timezone}
                />
              </div>
            )}
          </Folder>

          <Folder
            tone="violet"
            headingId="contacts"
            heading="Contacts"
            count={linkedContacts.length}
          >
            {linkedContacts.length > 0 ? (
              <ul className="rows">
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
              <p className="row text-muted">No contacts linked yet.</p>
            )}
            {!isArchived && (
              <div className="row">
                <LinkContact
                  applicationId={application.id}
                  options={allContacts
                    .filter(({ id }) => !linkedIds.has(id))
                    .map(({ id, name, company, email }) => {
                      // Tells apart contacts with the same name.
                      const detail = company?.name ?? email;
                      return {
                        id,
                        label: detail ? `${name} (${detail})` : name,
                      };
                    })}
                  hasContacts={allContacts.length > 0}
                />
              </div>
            )}
          </Folder>

          <Folder tone="stone" headingId="history" heading="Status history">
            <StatusHistory
              entries={history}
              timezone={user.timezone}
              readOnly={isArchived}
            />
            {!isArchived && (
              <div className="row">
                <PastEventForm
                  applicationId={application.id}
                  timezone={user.timezone}
                />
              </div>
            )}
          </Folder>
        </div>
      </div>

      <ConfirmDelete
        prominent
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
    <div className={wide ? "col-span-2" : undefined}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-medium whitespace-pre-wrap [overflow-wrap:anywhere]">
        {children ?? <span className="font-normal text-muted">Not set</span>}
      </dd>
    </div>
  );
}
