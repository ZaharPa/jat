# JAT requirements

## Product and scope

JAT is a multi-user web application for tracking a job search. The project creator is the first user. Each user has a personal workspace and may only access and manage their own data.

- Provide email/password registration, sign-in, sign-out, sessions, email verification and password reset. Social login is deferred.
- Anyone can register, without an invitation.
- A privacy page, open to everyone, says what JAT stores, which services handle it, and how to download or delete it. The welcome, registration and settings pages link to it. Update it when JAT stores something new or uses another service.
- Require a confirmed email address before the first sign-in. Do not reveal whether an email already has an account.
- A copy of JAT that cannot send emails works without them. Registering signs the user in at once. Registering an email that already has an account says so. A forgotten password cannot be reset, and the registration page warns about it.
- Let visitors try JAT without registering, in a demo with sample data. See [Demo](#demo).
- Let users download all their retained workspace data as one JSON file from the settings page, at any time. See [Data export](#data-export).
- Let users load such a file back. See [Data import](#data-import).
- Include permanent account deletion in the first public release. Users confirm it with their password. Offer an optional export of all retained workspace data before deletion, including archived records. Export is not required for deletion.
- Create, view and edit applications. Allow multiple applications to the same company and role.
- Provide both a searchable, filterable, sortable Table View and a Kanban Board with drag-and-drop status changes and a non-drag status control. Both use the same application data and status-change rules. Default to Table and remember the last selected view on the user profile.
- Track interviews and assessments separately, with notes and reusable contacts linked to applications.
- Support independent and application-related reminders. Show in-app reminders in Upcoming, Overdue, No deadline and Completed sections. Deadlines are optional and include a date and time when set. Users can complete and reopen reminders.
- Provide a dashboard with counts by status, upcoming activities and basic statistics. The period is selectable and defaults to the last 30 days.
- Provide AI help with filling in a new application from a job vacancy, and interview preparation. See [AI features](#ai-features).
- Use English initially. Offer an optional timezone setting with browser timezone as the fallback.

## Demo

- “Try the demo” on the welcome page opens a workspace filled with sample applications, companies, contacts, interviews, notes and reminders. It needs no name, email or password. The main use is letting recruiters look at JAT.
- The visitor can add, change and delete records as in any workspace. Each demo is a separate copy: changes never reach the sample data, other demos or other users.
- A demo ends 24 hours after it was opened, and its data is deleted. Opening the demo again gives a new copy with the original sample data. A note on every page says so.
- A signed-in user who opens the demo stays in their own account.
- A demo has no account to delete and cannot load data files. It allows 5 AI requests and 5 vacancy links.

## Applications

Company, job title and status are required. Users can select an existing company or create one directly from the application form. Warn about matching company names within the workspace.

Job URL, description, location, work arrangement, employment type, salary details, main responsibilities, main requirements and application date are optional. If a salary amount is entered, currency and period are required. Maximum must be at least minimum when both are given.

Work arrangement is On-site, Hybrid or Remote. Employment type is Full-time, Part-time, Contract, Temporary or Internship. The salary period is an hour, day, month or year.

Statuses are Saved, Applied, Screening, Interview, Offer, Rejected and Withdrawn. New applications default to Saved; users may record an existing application at another stage. Transitions may move in any order. Interviews and assessments do not automatically change status. After the user adds an interview that is not cancelled to a Saved or Applied application, offer to change the status to Interview. The user can decline, and the interview is saved either way. Accepting follows the same rules as any status change, including asking for a missing application date.

When an application is created in or changed to Applied, Screening, Interview, Offer or Rejected and has no application date, ask for the date. Suggest today, in the user's timezone, only when an existing application changes to Applied; otherwise leave the field blank. Users can skip the question, and the status is saved either way. Never overwrite an existing date. The rule is the same in Table View and on the Kanban Board. Explain in the prompt that applications without a date are left out of the response rate.

In Table View, search covers the job title and company name. Every word must match, in either field, ignoring case. Filters cover status, work arrangement and employment type, one value each. Sort by when the application was added, application date, job title or company; newest added comes first by default, and applications without a date come last when sorting by date. Search, filters and sorting combine, and the page's address keeps them. Lists are split into pages of 25.

The Kanban Board shows all current applications in seven columns, one for each status. It has no search, filters or pages. In each column, the application whose status changed last comes first; there is no manual order, and recording a past event does not move a card. Users change a status by dragging a card to another column or with the card's “Change status” button, which works with the keyboard. If the status cannot be saved, the card returns to its column and a message says why. When the application date is missing, JAT asks for it in a dialog, and cancelling leaves the status unchanged. JAT opens the last view used on any device. Archived applications, and page addresses with a search, filters or sorting, always show in the table.

Both views show what is next for an application: the earliest Pending interview or Pending assessment deadline that is still to come, however far ahead. Reminders are not included, and archived applications show nothing.

## Status history

Create an initial history entry when creating an application. Changing the current status updates the application and creates a history entry in the same transaction. Selecting the current status does nothing.

Users may record a past event without changing the current status. The event time is distinct from the recording time and cannot be in the future. Entries are immutable in normal use and shown newest first by event time, recording time and entry ID for exact ties. An inserted past event may have an unknown previous status. Existing entries keep their recorded values.

Users may mark a history entry, including the initial one, as a mistake after confirming, and may remove the mark. A marked entry stays visible in the history with a clear label. It is ignored as evidence of submission and in all dashboard metrics. Marking an entry does not change the current status. If the current status is also wrong, the user changes it through the normal status control, which creates its own entry.

## Related records and lifecycle

- Notes are editable, deletable plain text without a required title. Text between double asterisks, as in `**bold**`, shows as bold. There is no other formatting, and HTML shows as typed. Default to newest-created first and allow sorting by creation or modification time. Deleting a note asks for confirmation.
- Contacts are reusable across applications and may optionally belong to a company. Only the name is required. Warn about a matching email within the workspace, ignoring case, but let the user save anyway. A phone number may contain digits, spaces, `+ ( ) - . /` and an extension such as “ext. 12”, with 5 to 15 digits before the extension. An application links to a contact at most once, with an optional role such as “Recruiter”. Removing a contact from an application asks for confirmation and keeps the contact.
- Deleting a contact removes its links, including those to archived applications, but preserves the applications. The confirmation names every application affected and says which are archived.
- Interviews require a type and a scheduled date and time, which may be in the past. The types are Phone screen, Technical, Behavioral, Final and Other. Duration and location are optional; duration is in whole minutes, up to 24 hours, and location may be a physical place or meeting URL. A meeting URL shows as a link. Each interview has one outcome: Pending, Passed, Failed or Cancelled. New interviews default to Pending. Interviews can be edited and deleted, and deleting one asks for confirmation. List the latest scheduled first.
- Assessments require a type. The types are Coding test, Take-home, Aptitude test and Other. They may have a deadline, with a date and time, which may be in the past. Use a single status of Pending, Passed or Failed for the MVP, defaulting to Pending. This does not distinguish a submitted assessment awaiting a result. Assessments can be edited and deleted, and deleting one asks for confirmation. List the latest deadline first, then assessments without one, newest added first.
- Reminders require a text of up to 500 characters. They may have a deadline, with a date and time, which may be in the past. They may be for one application, which the user can choose, change or remove later. Reminders can be edited, completed, reopened and deleted, and deleting one asks for confirmation. A reminder is overdue once its deadline has passed. List the earliest deadline first in Upcoming and Overdue, the newest added first in No deadline, and the latest completed first in Completed. An application also lists its own reminders, in the same order of sections, and marks the overdue and completed ones.
- Interview and assessment types use fixed categories plus Other, which may have an optional description.

Archiving preserves an application and its related records without changing status. It needs no confirmation, because restoring undoes it. Table View shows current applications, with archived ones in a separate list that has the same search, filters and sorting. Restore before modifying any application-specific records or links, including reminders and contact associations. The one exception is deleting a contact, which also removes it from archived applications. Reminders for an archived application remain visible within it and leave every section of the reminder list, including Overdue and Completed, until it is restored.

Permanent application deletion is a separate, confirmed action, available whether or not the application is archived. It removes history, interviews, practice questions, assessments, notes, linked reminders and contact links. Reusable contacts and companies remain. Company deletion is blocked while applications, including archived ones, or contacts reference it.

Permanent account deletion removes the entire personal workspace, including archived applications, companies, contacts, interviews, practice questions, assessments, notes, and all reminders. It is reached from the settings page, needs the current password, takes effect at once and signs the user out on every device. An optional export before deletion includes all retained workspace data, including archived records.

## Data export

- The settings page downloads one JSON file with the user's profile and settings, companies, contacts, applications and reminders. Each application has its status history, including entries marked as mistakes, and its interviews, practice questions, assessments, notes and contact links. Archived applications and completed reminders are included.
- The file has nothing of other users. It leaves out passwords, sessions and the counts behind usage limits.
- Times are in UTC, and the application date is a date only. Records refer to each other by their IDs.

## Data import

- On the settings page, a user can load a file that the data export made, from their own account or another one, such as an account in another copy of JAT.
- JAT adds only what the user does not have. It never changes or deletes what is there, so loading a file again adds nothing. Records are recognised by their IDs, not their names, so a company entered by hand and the same one from a file are two companies.
- Everything the user deleted after downloading the file comes back.
- An application that the user already has keeps its details, status and history. Missing interviews, assessments, notes, contact links and reminders are added to it, and missing practice questions if it has none of that type. Nothing is added to an application that is archived in JAT, and the page says how many records were left out for that reason.
- The user’s name, email, timezone and preferred view do not change.
- Every value must pass the same checks as in JAT’s forms. If one does not, nothing is added, and the message names the record.
- After loading, the page says how many records of each kind were added.
- A file can have up to 4 MB.

## AI features

- On the page for adding an application, a user can give a link to a vacancy or paste its text, and have AI fill in the form. The user reviews and can edit every value, and nothing is saved until the user saves the application. Existing application rules apply, including required fields, salary rules and company-name warnings.
    - It fills in the job title, company, location, work arrangement, employment type, salary, main responsibilities, main requirements and job description. The description is the vacancy’s own text, unchanged. A link also goes into the job link. It never fills in the status or application date.
    - What the vacancy does not state stays empty, and the page lists it. AI must quote the vacancy for each value, and JAT drops a value whose quote is not in the text. A currency needs its code or a sign that no other currency uses, so “$” alone is not enough.
    - Each value is labelled “From the vacancy” if the text itself has it, or “AI interpretation” if AI chose an option or shortened the text, with the words it is based on where they help. The label goes away when the user changes the value, and is not saved.
    - Values the user entered are kept. A salary is filled in only if all its fields are empty. Reading another vacancy replaces the earlier one's values that the user has not changed.
    - A company the user already has is chosen by its name. Otherwise the name is proposed as a new company.
    - The page says what is sent to which service before the user asks.
    - A link can lead to any public site. JAT opens that one page, and only if the user pasted no text. What the page states about the job in its data for search engines ([JobPosting](https://schema.org/JobPosting)) comes before what AI finds in the text.
    - If JAT cannot read the page, it keeps the link in the form and asks for the text. This happens on sites that block apps, need a sign-in or need a browser to show the vacancy. JAT does not work around that.
    - Each user can have 30 links opened in 24 hours.
- On an application's page, a user can have AI write 8 practice questions for a type of interview: Phone screen, Technical, Behavioral or Final. The type of the next pending interview is chosen first.
    - Each question opens to show what a good answer covers and, if there are any, the words of the application it is based on. JAT removes a quote that is not there. The page says that AI wrote the questions, and when.
    - They use the job title, main responsibilities, main requirements and job description. At least one of the last three is needed. If the job description is too long, only its start is sent, and the page says so. The page also says what is sent to which service before the user asks.
    - The questions are saved with the application, one set for each type. A user can replace a set with new questions or delete it, after confirming. If new questions cannot be written, the old ones stay.
    - The questions of an archived application can be read but not changed. They also stay readable when AI is switched off.
- AI does not create or change records on its own. It writes practice questions only when the user asks for them. Applications can always be created and edited without AI.
- AI runs only when the user asks for it. Each user can send 30 requests in 24 hours, and all users together 100. A slow, failed or refused request shows a clear message.
- AI features accept texts of up to 15,000 characters.
- AI can be switched off for the whole of JAT, and everything else keeps working.

## Dashboard definitions

- The dashboard is the first page after signing in. It shows the Unarchived count, labelled Current like the list of applications, the Ongoing and Lifetime counts, and a count of unarchived applications for each status. The Current count and each status link to the matching list of applications.
- At the top, the dashboard shows the next interview among the upcoming activities, or the earliest upcoming activity if there is no interview. It links to the same place as in the list.
- Upcoming activities are the interviews, assessment deadlines and reminder deadlines in the next 7 days, counted as 168 hours from now, earliest first. They cover Pending interviews, Pending assessments and reminders that are not completed. Leave out those of archived applications. An activity leaves the list when its time comes. Each one links to its application, or to the reminder list for a reminder without one.
- Before them, the dashboard shows open reminders whose deadline passed in the last 7 days, earliest first, again without those of archived applications. The section appears only when there are any. Older overdue reminders are shown only in the reminder list.
- Unarchived counts all unarchived applications. Ongoing counts unarchived Saved, Applied, Screening, Interview and Offer applications. Lifetime counts all retained applications, including archived ones.
- Applied, Screening, Interview, Offer and Rejected are evidence of submission, either as the current status or as the new status of a history entry not marked as a mistake. Withdrawn alone is insufficient.
- For a selected period, the response-rate cohort contains submitted applications with a known submission date in that period. Exclude applications without `appliedOn`; do not substitute creation time.
- The numerator counts each cohort application once if its current status, or the new status of any history entry not marked as a mistake, is Screening, Interview, Offer or Rejected. A qualifying response may occur after the selected submission period. Divide by the number of applications in the cohort. Show “No data” if the denominator is zero. Automated rejections may count as responses.
- The statistics are submitted applications, interviews held and the response rate. The periods are the last 7, 30 and 90 days and all time, and the page's address keeps the choice. The numbers include archived applications. The section appears once the user has an application.
- Submitted applications are the response-rate cohort. Interviews held are those whose scheduled time is in the period and has passed, except Cancelled ones. Pending ones count, because the user may not have recorded the outcome yet.
- A period ends now and starts that many times 24 hours earlier. For application dates, it covers the days from the date of its start through today, in the configured timezone. Future dates do not count, also for all time.
- Use the date appropriate to each period-based metric, such as submission date, status event time, interview time or reminder deadline.

## Time conventions

Store timestamps in UTC. Enter and display them using the configured timezone, falling back to the browser timezone. Keep `appliedOn` date-only.

## Deferred

Other product AI features, email notifications, recurring reminders, team workspaces, calendar integrations and additional languages are outside the initial scope. CSV import/export was discussed as a later enhancement, apart from the [JSON export](#data-export) and [import](#data-import). Hosting is selected after the local MVP.

