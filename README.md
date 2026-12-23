# JAT

A multi-user web app for tracking a job search. It is at an early stage: only the project foundation and a welcome page exist so far.

## Run it locally

You need Node.js 22.12 or later in the 22 line, or 24 and later. `.nvmrc` selects version 22, the one used during setup.

```bash
cp .env.example .env
docker compose up -d --wait
npm ci
npm run dev
```

Then open <http://localhost:3000>. The second command starts the [local database](#local-database). `.env` holds your local settings and is not committed.

## Local database

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Compose, included in Docker Desktop. One container runs PostgreSQL 18 with two databases. The app connects to the one in `DATABASE_URL`, set in `.env`.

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

If port 5432 is already in use, set `POSTGRES_PORT=5433` in `.env`, change the port in `DATABASE_URL` to match, and start again.

### Schema and migrations

The app uses [Prisma 7](https://www.prisma.io/docs/orm/v7). The schema is in `prisma/schema.prisma` and has no tables yet. Server code imports the shared client from `src/lib/prisma.ts`.

After changing the schema, run `npm run db:migrate -- --name what_changed`. It creates a migration in `prisma/migrations`, applies it to the database in `DATABASE_URL` and regenerates the client. Commit the migration with the schema change.

The generated client in `src/generated/` is not committed. `npm ci` creates it. Run `npm run db:generate` if it is missing or out of date, for example after switching branches.

Keep the three Prisma packages on version 7. See the [authentication decision](docs/decisions.md#decision-87--authentication-library).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check types |
| `npm run lint` | Run ESLint |
| `npm run db:migrate` | Create and apply a migration after a schema change |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |

## Documentation

- [Requirements](docs/requirements.md)
- [Decisions](docs/decisions.md)
- [Data model](docs/data-model.md)
- [Instructions for coding agents](AGENTS.md)
