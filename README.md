# JAT

JAT is a web app that keeps a whole job search in one place: applications, interviews, reminders, companies and contacts.

**[Live demo](https://jat-drab.vercel.app)**: press "Try the demo". It has sample data and needs no registration.

![JAT dashboard with the next interview, overdue reminders and applications by status](docs/images/dashboard.png)

**Built with:** TypeScript, Next.js (App Router), React, Tailwind CSS, PostgreSQL, Prisma, Better Auth, Vitest, Playwright, GitHub Actions, Vercel and Neon.

## Features

- Applications as a table or a drag-and-drop board, with search, filters and a history of every status change
- Interviews, assessments, notes, contacts and reminders linked to each application
- A dashboard with the next 7 days and statistics for a chosen period
- AI that fills in an application from a vacancy's link or text. Code drops every value that AI cannot back with an exact quote
- Practice questions for interviews, written by AI
- Separate data for each user, with export, import and account deletion

## How I used AI

AI coding agents wrote most of the code. I used them in a fixed process rather than asking for a whole app at once:

- **Requirements and decisions come first.** They are in [requirements](docs/requirements.md), [decisions](docs/decisions.md) and [data model](docs/data-model.md). Agents propose options, and I approve a decision before it is built.
- **One task at a time.** [AGENTS.md](AGENTS.md) makes agents explain their approach and acceptance criteria before they write code.
- **Every change is checked.** Changes go through pull requests, where GitHub Actions runs the type check, ESLint, and unit, database and browser tests.

## Run it locally

You need Node.js 22.12 or later in the 22 line, or 24 and later. `.nvmrc` selects version 22, the one used during setup.

```bash
cp .env.example .env
docker compose up -d --wait
npm ci
npm run db:migrate
npm run dev
```

Then open <http://localhost:3000>. The second command starts the [local database](#local-database) and [test inbox](#email), and the fourth creates its tables. `.env` holds your local settings and is not committed.

After pulling changes, run `docker compose up -d --wait`, `npm ci` and `npm run db:migrate` again, and copy any new lines from `.env.example` to `.env`.

## Local database

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Compose, included in Docker Desktop. One container runs PostgreSQL 18 with two databases. The app connects to the one in `DATABASE_URL` and tests to the one in `TEST_DATABASE_URL`, both set in `.env`.

| Database | Used for | Connection URL |
|---|---|---|
| `jat_dev` | Development | `postgresql://jat:jat_local_only@localhost:5432/jat_dev` |
| `jat_test` | Automated tests | `postgresql://jat:jat_local_only@localhost:5432/jat_test` |

The password is for local use only. Never reuse it for a deployed database.

| Command | What it does |
|---|---|
| `docker compose up -d --wait` | Start PostgreSQL and wait until it is ready |
| `docker compose stop` | Stop it and keep the data |
| `docker compose down -v` | Delete **all data in both databases**; the next start creates them empty |
| `docker compose exec db psql -U jat jat_dev` | Open a SQL prompt on the development database |

If port 5432 is already in use, set `POSTGRES_PORT=5433` in `.env`, change the port in `DATABASE_URL` and `TEST_DATABASE_URL` to match, and start again.

### Schema and migrations

The app uses [Prisma 7](https://www.prisma.io/docs/orm/v7). The schema is in `prisma/schema.prisma`. Server code imports the shared client from `src/lib/prisma.ts`.

After changing the schema, run `npm run db:migrate -- --name what_changed`. It creates a migration in `prisma/migrations`, applies it to the database in `DATABASE_URL` and regenerates the client. Commit the migration with the schema change.

The generated client in `src/generated/` is not committed. `npm ci` creates it. Run `npm run db:generate` if it is missing or out of date, for example after switching branches.

Keep the three Prisma packages on version 7. See the [authentication decision](docs/decisions.md#decision-87--authentication-library).

## Accounts

[Better Auth](https://better-auth.com) handles passwords and sessions. It needs `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` in `.env`. The code is in `src/lib/auth/`.

- Call `requireUser()` from `src/lib/auth/session.ts` in every protected page and Server Action. It returns the signed-in user, extends their session and sends signed-out visitors to the sign-in page.
- Forms go through `callAuth()` in `src/lib/auth/request.ts` rather than `auth.api`, which skips Better Auth's rate limits. The limits apply to production builds only.
- New accounts must confirm their email before signing in. Accounts created before this was added get a link at their next sign-in. `ACCOUNT_EMAILS="off"` skips this and turns password reset off, for a copy that cannot send emails. Check it with `areEmailsOn()`.

## Workspace data

Each user may only reach their own records. `src/lib/companies/companies.ts` shows the pattern that every other record type follows:

- Each function takes the user's ID first and uses it in every query. Pass the ID from `requireUser()`, never one from a form or URL.
- Another user's record looks the same as one that does not exist, so nobody can find out whether an ID is in use.
- Functions list the fields they save, so extra input cannot change a record's owner.
- Functions check IDs with `isUuid()` first, because PostgreSQL fails on any other text.
- A link between two records includes the user, so the database refuses a link to another user's record. See `company` in the `Application` model.
- Archived applications cannot change until they are restored. Every function that changes an application, or a record that belongs to one, calls `lockApplication()` first and saves nothing if it is archived. The one exception is deleting a contact, which also removes its links to archived applications.
- Tests in `tests/integration/` use two users to show that neither can list, read, change or delete the other's records.

ESLint stops pages and components from importing the Prisma client directly.

Users can download their data as JSON. When you add a table, also add it to `src/lib/export/export-workspace.ts`, or to the list of tables left out in `tests/integration/export.test.ts`, which fails until you do one of them.

They can also load that file back. When you add a field or a table, read it in `src/lib/import/read-file.ts` and save it in `import-workspace.ts` there. `tests/integration/import.test.ts` fails until everything in the export comes back. The import is the one place that looks at IDs of all users, to give a record a new ID if another user has the same one.

Users can also delete their account, and the database deletes their records with it. A new table needs `onDelete: Cascade` on its link to the user or application. Add a record of it to `tests/support/full-workspace.ts`: `tests/integration/delete-account.test.ts` fails until you do, and then checks that nothing is left.

## Demo

"Try the demo" on the welcome page creates a user with sample data and no password, who is deleted after 24 hours. The code is in `src/lib/demo/`. Change what a demo starts with in `sample-data.ts` there, which uses the format of "Download my data". When you add a feature, add an example of it. Use `isDemoUser()` to switch something off in the demo.

## Dates and times

Moments are stored in UTC. Show them with `<DateTime>` from `src/components/date-time.tsx`, which uses the signed-in user's `timezone`, or the browser's if it is not set. Show dates without a time, such as a submission date, with `formatDateOnly()` from `src/lib/time/format.ts`, which never converts them.

When a form asks for a date and time, read it with `parseLocalDateTime()` from `src/lib/time/local-time.ts`, in the user's `timezone`. If that is not set, the form must also send the browser's. See `getTimezone()` in `src/lib/applications/status-actions.ts`. A form that also edits saved times fills them in with `getLocalDateTime()` and sends the timezone it shows, because the setting can change while the form is open. See `src/components/interview-form.tsx`.

Pages for signed-in users go in `src/app/(signed-in)/`, which gives them the page tabs. The tabs are in `src/components/page-folder.tsx`. For colors, buttons, fields and folders, use the classes in `src/app/globals.css`, which work in light and dark, and the colors in `src/components/tones.ts`.

## Email

Locally, [Mailpit](https://mailpit.axllent.org) catches every email instead of delivering it. It starts with the database. Read the emails at <http://localhost:8025>. They are lost when the container is removed.

`SMTP_URL` and `EMAIL_FROM` in `.env` set the mail server and the sender. The emails are written in `src/lib/auth/emails.ts` and sent by `src/lib/email/send-email.ts`. If sending fails, the page looks the same, so check the server's log.

## AI service

The AI features use [Groq](https://groq.com)'s free plan. There are two: filling in a new application from a link to a vacancy or its pasted text, in `src/lib/vacancies/`, and practice questions for interviews, in `src/lib/practice/`. Without a key they are off, and the rest of JAT works as usual.

1. Create a free key at <https://console.groq.com/keys>. Do not add a payment card, so nothing can be charged.
2. Put it in `.env` as `GROQ_API_KEY`. Never commit it or share it.
3. Run `npm run ai:check`. It sends one small request and prints the answer.

The code is in `src/lib/ai/`. Features call `askAi()` in `ai.ts`, which enforces the limits in `usage.ts`, and check `isAiEnabled()` before showing an AI button. `ai:check` skips JAT's own limits. To use another service, write a file like `groq.ts` for it and change `provider` in `ai.ts`. The reasons are in the [AI service decision](docs/decisions.md#ai-service).

AI must quote the vacancy for each value, and `readSuggestions()` in `src/lib/vacancies/suggestions.ts` drops every value whose quote is not in the text. Code decides whether a value is labelled as the vacancy's own or AI's interpretation, never the AI.

Links are opened by `openPage()` in `src/lib/web-page/`, which refuses private addresses. Use it for every address that a user gives, and never `fetch()`. The rules are in the [product decisions](docs/decisions.md#product-and-data-decisions).

Automated tests never call the real service or open real sites. In browser tests, `tests/support/fake-groq.mjs` answers for them.

## Put it online

The live copy is at <https://jat-drab.vercel.app>. It runs on [Vercel](https://vercel.com) with a [Neon](https://neon.com) database, both on free plans. Add no payment card. The reasons are in the [hosting decision](docs/decisions.md#hosting).

1. **Vercel:** sign up with GitHub on the Hobby plan and import this repository. Skip the Prisma Postgres offer. The first deployment fails, because there is no database yet.
2. **Neon:** install [Neon from Vercel's marketplace](https://vercel.com/marketplace/neon) with a new Neon account. Choose Frankfurt and the Free plan, and turn Auth off. Connect it to the project for **Production** only, without a prefix. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for you. JAT ignores the other variables it adds.
3. In the project's **Environment Variables**, add the settings below for **Production** only.
4. Under **Deployments**, redeploy the failed deployment as **Production**.
5. Open the address from the **Domains** page in a private browser window. If it asks for a Vercel sign-in, turn Vercel Authentication off for production in **Deployment Protection**.
6. Register. Use a password manager, because a forgotten password cannot be reset.

| Setting | Value |
|---|---|
| `BETTER_AUTH_URL` | The address from the **Domains** page, such as `https://your-project.vercel.app`, without a slash at the end |
| `BETTER_AUTH_SECRET` | A new secret. `.env.example` has the command that makes one |
| `ACCOUNT_EMAILS` | `off` |
| `GROQ_API_KEY` | Your Groq key. Leave it out to keep AI off |

Anyone with the address can then register or try the demo.

To turn emails on later, you need your own domain. Verify it in a free [Resend](https://resend.com) account and create an API key that may only send emails. Then remove `ACCOUNT_EMAILS`, set `SMTP_URL` to `smtps://resend:YOUR_API_KEY@smtp.resend.com:465` and `EMAIL_FROM` to an address at your domain, and redeploy. People who registered before that confirm their address at their next sign-in.

After that, every merge to `main` applies new migrations and updates the live copy. `vercel.json` has the build command and region, and stops other branches from being deployed. Write migrations so that the version still running keeps working while the new one is built.

## Tests

Unit and database tests use [Vitest](https://vitest.dev). Browser tests use [Playwright](https://playwright.dev). Start the [local database and test inbox](#run-it-locally) first, and check that `.env` has the `TEST_DATABASE_URL` line from `.env.example`.

| Command | What it runs | Where the tests are |
|---|---|---|
| `npm run test:unit` | Unit tests, without a database | `*.test.ts` files next to the code in `src/` |
| `npm run test:integration` | Tests against `jat_test` | `tests/integration/` |
| `npm test` | Both of the above | |
| `npm run test:e2e` | Browser tests against a production build | `tests/e2e/` |

Run `npx playwright install chromium` once before the first browser test, and again after a Playwright update.

Tests may delete data, so they refuse to run against anything except a local database named `jat_test`. Database and browser tests apply pending migrations to it first. Browser tests build the app and serve it on ports 3100 and 3101, so they can run next to `npm run dev`.

### Checks on pull requests

GitHub Actions runs the type check, ESLint and all tests on every pull request, using `.github/workflows/checks.yml`. If a browser test fails, the run's page has a trace to download. Open it with `npx playwright show-trace`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check types |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit and database tests |
| `npm run test:e2e` | Run browser tests |
| `npm run ai:check` | Check the AI service key with one small request |
| `npm run db:migrate` | Apply new migrations, and create one after a schema change |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |

## Documentation

- [Requirements](docs/requirements.md)
- [Decisions](docs/decisions.md)
- [Data model](docs/data-model.md)
- [Instructions for coding agents](AGENTS.md)
