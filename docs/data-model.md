# JAT conceptual data model

This is the domain model. Better Auth is the selected authentication library and Prisma 7 is the initial ORM version. The tables Better Auth needs are described under [Session, Account and Verification](#session-account-and-verification).

## Relationships

- User has many Applications, Companies, Contacts and Reminders.
- Company belongs to one User and has many Applications and optionally associated Contacts.
- Application belongs to one User and one Company. It has many StatusHistory entries, Interviews, PracticeSets, Assessments, Notes and linked Reminders.
- Applications and Contacts have a many-to-many relationship through ApplicationContact.
- Reminder belongs to one User and may reference an Application.

All linked workspace records must belong to the same user. Companies and contacts are personal to each workspace. Authentication and application-level authorization are separate responsibilities.

## User

Fields are UUID `id`, required `name` and unique `email`, `preferredView` defaulting to Table, optional `timezone` (an IANA name such as `Europe/Kyiv`; empty means the browser’s timezone), and creation and update timestamps. `demoExpiresAt` is set only for visitors who try the demo, and says when it ends. Better Auth also requires `emailVerified` and an optional `image`, which JAT does not use. Emails are stored in lower case. Changing preferences preserves workspace data.

Permanent account deletion removes all retained workspace data, including archived applications and independent reminders. Users can download all retained workspace data as one JSON file at any time, so also before deletion. See [Data export](requirements.md#data-export).

## Session, Account and Verification

Better Auth owns these records. All have UUID IDs.

- Session is one signed-in browser. It belongs to a User and stores a unique token, an expiry time, whether the user chose “Remember me”, and the IP address and browser description.
- Account is one way to sign in. It belongs to a User and stores the password hash. Its fields for social login stay empty while that is deferred.
- Verification holds the short-lived password reset tokens, hashed. Email confirmation links are signed instead and need no record.

Deleting a user deletes their sessions, accounts and password reset tokens. JAT deletes the tokens itself, because Verification has no relation to User.

## RateLimit

Better Auth owns these records too. Each counts one IP address’s recent requests of one kind, such as signing in. Fields are UUID `id`, unique `key` (the IP address and the kind), `count` and `lastRequest`. They belong to no user, are not exported, and are deleted some time after the last request.

## Company

Fields are UUID `id` and `userId`, required `name`, optional `website`, `location` and `notes`, and creation and update timestamps. Deleting a user deletes their companies. Names are trimmed. The website is a full `http` or `https` address; `https://` is added when the user leaves it out. Matching names in the same workspace, ignoring case and extra spaces, produce a warning. A company cannot be deleted while applications or contacts reference it.

## Application

Fields are UUID `id`, `userId` and `companyId`, required `jobTitle` and status enum, optional `jobUrl`, `jobDescription`, `responsibilities`, `requirements`, `location`, `workArrangement`, `employmentType`, decimal `salaryMin` and `salaryMax`, `salaryCurrency`, `salaryPeriod`, date-only `appliedOn`, and creation and update timestamps. A nullable `archivedAt` records when the user archived the application; restoring clears it.

`responsibilities` and `requirements` are plain text of up to 5,000 characters, usually a short list with one item on each line. AI can propose them, but once saved they are the user’s own like any other field.

The currency is an ISO 4217 code. The link to the company covers both `companyId` and `userId`, so the database refuses another user's company, and it refuses to delete a company in use.

Status values are Saved, Applied, Screening, Interview, Offer, Rejected and Withdrawn. Saved is the default. A salary amount requires currency and period, and maximum must be at least minimum when both are present. Duplicate applications are allowed.

Applied, Screening, Interview, Offer and Rejected establish evidence of submission. Withdrawn alone does not. Period-based submission metrics require `appliedOn`.

Archive and restore preserve status and related records. Restore before modifying application-specific records or links. Permanent deletion removes history, interviews, practice questions, assessments, notes, linked reminders and contact links. Companies and reusable contacts remain.

## StatusHistory

Each entry belongs to an application. Fields are UUID `id` and `applicationId`, nullable `previousStatus`, required `newStatus`, `changedAt` for when the event happened and `recordedAt` for when it was entered in JAT.

Create an initial entry with no previous status, in the same transaction as the application. Its two times are the moment of saving. A current-status change updates the application and creates an entry in the same transaction. Selecting the current status creates no entry. A manually inserted past event cannot be in the future, does not change current status and may have an unknown previous status. Existing entries keep their recorded values. A nullable `markedMistakeAt` records when the user marked the entry as a mistake; removing the mark clears it. Marked entries are displayed but ignored as evidence of submission and in all dashboard metrics.

Display newest first by `changedAt`, then `recordedAt`, then entry ID for stable ties. Archive and restore preserve history. Permanent application deletion removes it.

## Contact and ApplicationContact

Contact is reusable within a workspace and may reference a company. Fields are UUID `id` and `userId`, optional `companyId`, required `name`, optional `jobTitle`, `email`, `phone`, `linkedinUrl` and `notes`, and creation and update timestamps. Matching emails in the same workspace, ignoring case, produce a warning. The LinkedIn address is a full `http` or `https` address, completed like a company’s website. As with applications, the link to the company covers both `companyId` and `userId`.

ApplicationContact links an application and contact using their combined IDs as its identifier. Each pair can appear only once. The link has an optional free-text `role`, limited to 200 characters, and a creation timestamp. It also stores `userId`, so the database refuses a link between two users’ records. Deleting an application removes links while preserving contacts. Deleting a contact removes links, including those to archived applications, while preserving applications.

## Interview and Assessment

Interviews represent scheduled conversations and belong to an application. Fields are UUID `id` and `applicationId`, required `type`, optional `typeDescription`, required `scheduledAt`, optional `durationMinutes` and `location`, required `outcome`, and creation and update timestamps. Location can contain a meeting URL or physical location and is stored as typed, limited to 2,000 characters. Duration is from 1 to 1,440 minutes. Each interview has one outcome: Pending, Passed, Failed or Cancelled. The default is Pending. Display the latest `scheduledAt` first.

Interview types are Phone screen, Technical, Behavioral, Final and Other. Only Other keeps a `typeDescription`, limited to 200 characters.

Assessments represent tests or assignments and belong to an application. Fields are UUID `id` and `applicationId`, required `type`, optional `typeDescription` and `deadline`, required `status`, and creation and update timestamps. A single assessment status represents Pending, Passed or Failed. The default is Pending. No completion timestamp is required for the MVP. Display the latest `deadline` first, then assessments without one by `createdAt`, newest first.

Assessment types are Coding test, Take-home, Aptitude test and Other. As with interviews, only Other keeps a `typeDescription`, limited to 200 characters.

Both use fixed type categories plus Other with an optional custom description. Neither activity automatically changes application status.

## PracticeSet

One set of practice questions that AI wrote for an application and a type of interview. Fields are UUID `id` and `applicationId`, required `type`, `questions` and a creation timestamp. An application has at most one set for each type. The type is an interview type other than Other. A set belongs to the application, not to one Interview, so it can be made before an interview is scheduled.

`questions` is a JSON list of 4 to 8 items, usually 8. Each has a `question`, `answerTips` and a `quote`, which is empty if the question is not based on words of the application. A set never changes; new questions replace it. Like other application records, it cannot be replaced or deleted while the application is archived, and deleting the application deletes it.

## Note and Reminder

Notes belong to an application. Fields are UUID `id` and `applicationId`, required `text`, and creation and update timestamps. The text is stored as typed, including the `**` around bold text. It has no title and is limited to 10,000 characters. Notes can be edited and deleted. Saving the same text again does not count as a change. Sort by creation or modification time, defaulting to newest-created first.

Reminders belong to a user and optionally an application. Fields are UUID `id` and `userId`, optional `applicationId`, required `text`, optional `dueAt`, and creation and update timestamps. The text is limited to 500 characters. The link to the application covers both `applicationId` and `userId`, so the database refuses another user's application. A nullable `completedAt` represents completion; reopening clears it. Display Upcoming, Overdue, No deadline and Completed sections. Recurrence is deferred.

## OpenedLink

One link to a vacancy that JAT opened for a user in the last 24 hours, to enforce the limit. Fields are UUID `id` and `userId` and a creation timestamp. It does not hold the link. The user's older ones are deleted when JAT next opens a link for them. Deleting a user deletes these records.

## AiRequest

One request to the AI service in the last 24 hours, used only to enforce the limits. Fields are UUID `id`, `userId` and a creation timestamp. It holds nothing that was sent or answered. Older entries are deleted at the next request. Deleting a user clears `userId`, so the request still counts in the total for all users.

## Lifecycle

Archived applications retain their related records. Restore before changing notes, interviews, practice questions, assessments, reminders or contact links. Deleting a contact is the one exception: it also removes the contact from archived applications. The reminders of an archived application are visible within it but in no section of the reminder list. Permanent application deletion removes its related records and links, preserving reusable contacts and companies.

