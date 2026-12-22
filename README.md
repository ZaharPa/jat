# JAT

A multi-user web app for tracking a job search. It is at an early stage: only the project foundation and a welcome page exist so far.

## Run it locally

You need Node.js 22.12 or later in the 22 line, or 24 and later. `.nvmrc` selects version 22, the one used during setup.

```bash
npm ci
npm run dev
```

Then open <http://localhost:3000>.

## Local database

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Compose, included in Docker Desktop. One container runs PostgreSQL 18 with two databases. The app does not connect to them yet.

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

If port 5432 is already in use, create a `.env` file containing `POSTGRES_PORT=5433`, start again, and use that port in the URLs.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check types |
| `npm run lint` | Run ESLint |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |

## Documentation

- [Requirements](docs/requirements.md)
- [Decisions](docs/decisions.md)
- [Data model](docs/data-model.md)
- [Instructions for coding agents](AGENTS.md)
