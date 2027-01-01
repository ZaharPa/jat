# JAT decisions

This record contains confirmed decisions and their rationale. See [requirements](requirements.md) for product behavior and [data model](data-model.md) for relationships.

## Architecture

- Use TypeScript, Next.js with React, Tailwind CSS, PostgreSQL and Prisma. Use Docker Compose for local PostgreSQL 18, with separate development and test databases in one container. This supports learning Next.js while retaining a familiar TypeScript and React stack.
- Start with a modular monolith. Next.js server functionality covers the initial backend. Keep business logic separate from UI where appropriate. Use Server Actions for form mutations and Route Handlers where HTTP endpoints are needed.
- Defer NestJS, microservices, Redis, Kubernetes and background job infrastructure until a concrete need arises. A separate backend adds operational and development overhead.
- Use Vitest for unit and integration tests and Playwright for browser journeys. Use a separate PostgreSQL test database. Run relevant type, lint and test checks. GitHub Actions runs all of them on every pull request. Deployment preparation is planned for portfolio readiness.
- Include two product AI features before the first public release, after the dashboard: filling in a new application from a job vacancy, and interview preparation. They use data JAT already stores or the user supplies. See [AI service](#ai-service). Defer other AI features and agent frameworks. Codex is a development assistant.
- Host on Vercel and Neon. See [Hosting](#hosting).

## Decision 87 — Authentication library

- Select Better Auth as the maintained authentication library. The reasons are TypeScript support, Next.js App Router integration, PostgreSQL support, a Prisma adapter, email/password authentication, and active development and documentation.
- Use Prisma 7 initially under the supplied Better Auth adapter compatibility constraint. Revisit compatibility before a future Prisma major upgrade.
- Initial scope includes email/password registration, sign-in, sign-out, sessions, email verification and password reset. Defer social login.
- Registering does not sign the user in. They first confirm their email address through an emailed link, then sign in. Signing in with the right password before that sends a new link.
- Registration, sign-in and password reset requests never reveal whether an email has an account. Registering an email that already has one shows the same page, and the owner of the address gets an email saying so. This is why registering cannot sign the user in.
- Confirmation and password reset links work for 1 hour. A reset link works once, and using it ends the user's other reset links and all their sessions. It also confirms the email address, because the link was sent there. Reset tokens are stored hashed.
- Sign-in offers “Remember me”, off by default. A session ends 7 days after JAT was last used with it and 2 hours after without it, or at sign-out. Loading a page or saving something counts as use; an open, idle page does not. Closing the browser does not end a session. The database decides when a session ends, not the cookie.
- Forms use Server Actions that pass through Better Auth's request handler, so its rate limits apply. Only the confirmation link's address is a public Better Auth endpoint. The limits depend on the visitor's real IP address, which the host must pass on. See [Hosting](#hosting).
- Email confirmation can be turned off with `ACCOUNT_EMAILS="off"`, together with password reset, because both need emails. The user chose this for the live copy on 2027-01-01: JAT has no budget for a domain, and without one emails reach only the project creator. What it costs: people can register an address that is not theirs, registering shows whether an email has an account, and a forgotten password means losing the account. Addresses stay marked as unconfirmed, so people confirm theirs at the next sign-in once emails are on.
- Keep authentication and application-level authorization separate. Every protected operation must enforce user ownership and data isolation. Review implementation and configuration before public release.

## Demo for visitors

- Give visitors a demo, so that they see JAT with data and without registering. The user chose this on 2027-01-01.
- A demo is a normal user with sample data, no password and an end time. So every rule that separates users also separates demos, and no feature needs to know about them. A shared demo account was rejected, because visitors would see each other's changes.
- The sample data is in the format of the data export and goes through the same import, so it passes the same checks. Its dates are relative to today.
- An expired demo stops working at once. Its data is deleted when the next demo is opened, because JAT has no background jobs.
- At most 100 demos exist at once, and one IP address can open 10 an hour, because anyone can open one and the free database is small. Loading data files is off for the same reason.
- All demos together can use 30 of the 100 daily AI requests, so that they leave some for real users.

## Email delivery for account emails

- Use Resend to deliver email verification and password reset messages, once JAT has a domain. Until then the live copy sends no emails. The reasons are a free tier that fits a small launch, a Better Auth integration guide and standard SMTP support.
- Send through one server-side email module using Nodemailer over SMTP. Use Mailpit in Docker Compose for local development and automated tests, and Resend in production. Switch between them with environment variables.
- Do not await sending inside Better Auth hooks, so response times do not reveal whether an account exists. Log failures without reset or verification links. Leave the user's name out of the emails, because anyone can register someone else's address and choose the name. Next.js's `after()` keeps the serverless host running until the email is sent.
- Before turning emails on for the live copy, verify a sending subdomain with SPF and DKIM, and add DMARC. Keep the API key out of the repository.
- Revisit if volume approaches 100 emails a day or the chosen host blocks SMTP. Email notifications remain deferred.

## Hosting

- Run the app on Vercel's free Hobby plan and the database on Neon's free plan. The user chose them on 2027-01-01. There is no budget, so add no payment card. Render was the second choice, because its free plan takes about a minute to wake up. Netlify, Cloudflare, Supabase and Render's own database have limits that fit JAT worse.
- The live copy is public, and anyone can register. The user chose this on 2027-01-01, instead of a private copy first. Vercel's free plan is for personal, non-commercial use.
- Run both in Frankfurt (`fra1` and `aws-eu-central-1`), because a page makes several database queries and distance slows each one.
- Every merge to `main` updates the live copy and applies new migrations first. Other branches are never deployed, because their migrations would change the live database.
- The app uses Neon's pooled connection, because a serverless host can open many at once. Migrations use the direct one, as Neon advises. `@vercel/functions` closes idle connections before Vercel pauses the app.
- Better Auth's rate limits are counted in the database, because Vercel can run several servers that do not share memory. Vercel [sets the visitor's IP address itself](https://vercel.com/docs/headers/request-headers), so a visitor cannot fake another one to get around the limits.
- `next.config.ts` adds security headers to every page. No other site can show JAT inside its own page, and addresses, which can hold a reset token, are not passed on to other sites.
- Account emails are off, because Resend delivers only to its account's own address until JAT has a domain. See [Authentication library](#decision-87--authentication-library).
- Before sharing the address widely:
    - Ask Vercel whether opening a vacancy's link for a user is allowed, because its rules ban "scrapers" without defining them.
    - Plan backups, because Neon's free plan can only go back 6 hours.

## AI service

- Use Groq's free plan for the AI features. JAT is a learning project with no budget, so the spending limit is zero: add no payment card. When a free limit is reached, ask the user to try again later. Google Gemini's free plan was rejected because its terms require the paid service for apps offered in the UK or EU, and Ollama because it needs a strong computer and would be hard to host.
- Use the model `openai/gpt-oss-120b`. It is the larger of the two text models Groq lists for production use, and it can be made to answer in a fixed JSON shape.
- Keep the service easy to replace, because free plans change. Only one file, `src/lib/ai/groq.ts`, knows about Groq. Call its HTTP API directly, without a package.
- The API key stays on the server. Without one, the AI features are off and everything else works.
- AI runs only when a user asks for it. In any 24 hours, one user can send 30 requests and all users together 100. Failed requests count too. The 100 is the daily number in [Groq's published limits](https://console.groq.com/docs/rate-limits) on 2026-12-30. That page does not clearly separate its free and paid plans, so check the account's own limits page.
- AI features accept texts of up to 15,000 characters, because the same page allows 8,000 tokens a minute, for the question and answer together. A saved job description can be longer.
- Send only the text a feature needs, never the user's name, email or ID. Treat that text as data that may contain hidden instructions, and check every answer like user input. Log failures without the text or the answer.
- Groq [does not keep requests by default](https://console.groq.com/docs/your-data), except in logs for reliability and abuse, for up to 30 days. Turn on Zero Data Retention in its Data Controls to stop that too.

## Product and data decisions

- Individual accounts and personal workspaces are required from the beginning. Records belong to a user directly or through their application.
- Use UUIDs for user IDs. Display name is required. Timezone is optional with browser fallback. Store timestamps in UTC, display and enter them in the configured or browser timezone, and keep submission dates date-only.
- Include permanent account deletion in the first public release. Delete the entire personal workspace, including archived data and independent reminders. Offer an optional export of all retained workspace data before deletion.
- Users confirm account deletion with their password, so that someone who finds a browser left signed in cannot delete it. Attempts are limited to 5 a minute. The account is deleted at once, without a waiting period in which it could be restored. The only trace that stays is the time of recent AI requests, without the user, because they count toward the daily limit for all users. Those are deleted like all other AI request records.
- The export is one JSON file, because the records are linked to each other and a table format such as CSV would need a file for each kind. It is on the settings page and available at any time, not only before deleting the account. It has a `formatVersion`, which goes up when a change could break a program that reads the file. New fields are exported without extra work, and a test fails if a new table is neither exported nor listed as left out.
- Loading an export adds only what is missing. Replacing everything was rejected because it could delete newer data, and allowing it only in an empty account because it could not bring back a single deleted application. The history of an application that is already there is not added to, because it would no longer match the current status.
- Loaded records keep their IDs, so a file can go from one copy of JAT to another and back without doubling anything. If another user has the ID, because the file came from their account, the record gets a new one computed from it and the user's ID, so loading the file again still adds nothing.
- Anyone can edit the file, so it is treated like user input: all of it is checked before anything is saved, and it is saved as a whole or not at all. Its limit is 4 MB, because the server reads the whole file into memory. That is enough for hundreds of applications with long descriptions. Check it against the host's own limit once hosting is chosen. This limit applies to the requests of all forms, instead of Next.js's default of 1 MB.
- Both Table and Kanban are initial views over the same application data and logic. Default to Table and store the last view on the user profile. Include drag-and-drop and an alternative status control. Use the browser's own drag-and-drop, which needs no package. Order each column by the latest status change, taken from the status history, so there is no position to store.
- Require company, job title and status. Default status to Saved. Allow duplicate applications to the same company and role. Employment type and structured salary details are optional. Salary amounts require currency and period, and maximum must be at least minimum when both are present.
- Keep the submission date optional, but ask for it when an application without one is created in or changed to Applied, Screening, Interview, Offer or Rejected. Suggest today only when an existing application changes to Applied. Users can skip the question. This keeps the response rate representative without blocking status changes or storing guessed dates.
- Companies are personal workspace records. Warn about matching names, ignoring case and extra spaces, but let the user save anyway. When editing, warn only if the name changes to a matching one. Allow creating a company from the application form. Block company deletion while applications or contacts reference it.
- Contacts are reusable across applications. A contact may exist without a company and its company may differ from the application's. Warn about matching contact emails within a workspace. Deleting a contact deletes its links and preserves applications. This includes links to archived applications, which otherwise cannot change until restored: blocking the deletion would make users restore each application to delete one person’s details. The confirmation names the applications affected.
- Identify an ApplicationContact by the combined application and contact IDs. Allow one link per pair and an optional free-text relationship role.
- Archive and restore applications. Restore before changing any application-specific records or links, except that deleting a contact removes its links everywhere. Permanent application deletion removes application-specific records and links while preserving reusable contacts and companies.
- Create an initial history entry with each application. Entries are immutable in normal use. Changing current status and creating its history entry happen in one transaction. Selecting the current status creates no entry.
- Recording a past event does not change current status. It may have an unknown previous status; normal transitions record the previous status. Preserve existing entries. Sort by event time, recording time and entry ID, newest first. The ID provides stable ordering for exact ties without establishing chronology.
- A history entry can be marked as a mistake, and the mark can be removed. The entry keeps its recorded values and stays visible, but is ignored as evidence of submission and in all dashboard metrics. Marking does not change current status. This corrects statistics without deleting history or allowing entries to be rewritten.
- Keep Interview and Assessment separate. Interviews require a scheduled time and use fixed types plus Other, with optional duration and location. Location may be a place or meeting URL. Each interview has one outcome: Pending, Passed, Failed or Cancelled. The default is Pending.
- Assessments have an optional deadline and a single status such as Pending, Passed or Failed. There is no separate completion timestamp in the MVP. Neither activity changes application status automatically. Interviews can be added at any status, because a recruiter may make contact before the user applies. Adding one to a Saved or Applied application offers to change the status to Interview, so a forgotten status does not distort the statistics.
- Use fixed interview and assessment types plus Other with an optional custom description. Interview types are Phone screen, Technical, Behavioral, Final and Other. Assessment types are Coding test, Take-home, Aptitude test and Other.
- Notes use plain text without a required title and can be edited and deleted. The only formatting is bold, written as `**bold**`, which needs no Markdown package. Default to newest-created first and allow sorting by creation or modification time.
- Reminders may be independent or application-linked. Deadlines are optional, with date and time when set. Track completion with a timestamp and allow reopening. Show Upcoming, Overdue, No deadline and Completed sections. Recurrence is deferred. Reminders for an archived application stay visible inside it and leave every section of the reminder list, including Overdue, until it is restored, so a closed application does not keep asking for attention.
- Show unarchived, ongoing and lifetime counts separately. Ongoing includes unarchived Saved, Applied, Screening, Interview and Offer. Lifetime includes retained archived applications.
- Upcoming activities on the dashboard cover the next 7 days, whatever period is chosen for the statistics: Pending interviews, deadlines of Pending assessments, and deadlines of open reminders, without those of archived applications. The 7 days are 168 hours from now rather than calendar days, because the server does not know the browser's timezone when none is set.
- The dashboard also shows overdue reminders, so they are not missed by a user who does not open the reminder list. It goes back 7 days only, so old ones do not pile up there.
- The dashboard period is selectable and defaults to the last 30 days. Use the date appropriate to each metric. The response-rate cohort contains submitted applications with known submission dates in the selected period, with no creation-date fallback. Applied, Screening, Interview, Offer and Rejected are evidence of submission; Withdrawn alone is insufficient. Count each cohort application once if its current status, or the new status of any history entry not marked as a mistake, is Screening, Interview, Offer or Rejected, even if the response occurred later. Show No data for a zero denominator. Automated rejections may count.
- The dashboard statistics are submitted applications, interviews held and the response rate, over the last 7, 30 or 90 days or all time. They include archived applications, because archiving does not undo what happened. The server does not know the browser's timezone, so without a configured one the first day of a period is taken in UTC, and the last is late enough to count an application sent today anywhere. The edges can then differ by a day.
- AI never creates or changes a record on its own. When filling in an application from a vacancy, it proposes field values and the application is saved only after the user reviews and confirms them. Manual entry remains available. This keeps users in control of their data when AI misreads a description.
- Filling in a new application replaces the earlier plan to summarize the description of a saved one, because it saves the user typing. The main responsibilities and requirements are two editable fields of the application.
- JAT checks AI's answer with code rather than trusting it: each value needs an exact quote from the vacancy. This stops invented values, but not a real quote that AI misread, so the user reviews the form. AI never writes the job description, because it could change its meaning. Proposed values are not stored.
- Practice questions for interviews are saved, so they are still there when the user prepares over several days, and seeing them again uses no AI request. They are kept apart from the user's own notes and always labelled as written by AI, and the user cannot edit them. Each type of interview has its own set, which is replaced as a whole, so a set is stored as one JSON value rather than a record for each question. AI feedback on the user's answers was left for later, because every answer would use one of the 100 daily requests.
- A vacancy can also be given as a link to any public site, rather than to a fixed list of job sites. JAT never works around a site's blocks and does not pretend to be a browser; it falls back to pasted text. Running a browser on the server for pages that need one is too heavy for free hosting. Check the main job sites' terms before public release.
- A server that opens any link can be tricked into opening private addresses (server-side request forgery, SSRF). `src/lib/web-page/open-page.ts` is the only code that opens users' links, and it follows [OWASP's guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html):
    - Only `http` and `https` on their normal ports, without a user name or password.
    - Every address behind the name must be public, and JAT connects to the address it checked. Up to 3 redirects are followed, each checked in the same way.
    - Only web pages, up to 2 MB and 10 seconds. No cookies or data about the user are sent.
    - One error message for every reason, so it does not reveal anything about JAT's network.
    - OWASP also advises blocking internal addresses in the host's network settings. Before public release, check whether Vercel's free plan allows that.
- Read HTML with the `htmlparser2` package. It never runs a page's code, needs only a few small packages, and reads a page piece by piece, so a hostile page can be stopped early.

## Visual style

The style is called Ink. The user chose it from several drawn directions on 2027-01-01, because the plain black, white and grey pages looked dull.

- Thick black outlines, hard shadows and bright colors on white paper. The page is an open folder, and each section of JAT has a tab with its own color. The font is Rubik, which also has Ukrainian letters and is served by JAT itself.
- Every status has one color everywhere: Saved light grey, Applied blue, Screening violet, Interview yellow, Offer green, Rejected red and Withdrawn blue-grey. The name of the status always stands beside its color, so nothing depends on telling colors apart.
- The board shows each status as a folder. A status without applications is a narrow strip, which still accepts cards. Columns filled with color were rejected.
- The dark version follows the device's setting. Its blocks are dark with bright outlines and headings, because large bright areas on a dark page were too much. Only the open tab, strips, small labels and the main button stay filled.
- On narrow screens, the tabs become a menu and the folders of the board stand below each other.
- `src/app/globals.css` is the only place that knows what a color means in light and dark. Components name a color with `data-tone`, and `src/components/tones.ts` says which color belongs to what. This needs no package.

### Motion

The user chose these on 2027-01-01 after trying demos, because the site looked good but felt still. They are short and a little bouncy, like paper and real buttons.

- Buttons sink into their shadow, page tabs rise, and practice questions and the date window open smoothly.
- The folders on the welcome page come up from below one by one and lift when pointed at. The heading stays still, so it can be read at once.
- Opening another section only fades its content in. The folder and the content stay in place, because the user found even small moves shaky. Pages that slide were considered first.
- The dashboard's blocks arrive one after another and its numbers count up, but only the first time after JAT is opened or reloaded.
- On the board, a dragged card tilts, the folder under it wobbles and the card bounces when it lands. Moving an application to Offer throws confetti, here and on the application's page.
- A completed reminder is crossed out and slides away. This makes completing one about half a second slower.
- People whose device asks for less motion see none of this.
- `src/app/motion.css` has all of it except the confetti and the tilted card, which need JavaScript. This needs no package.

