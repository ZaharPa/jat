# JAT

A multi-user web app for tracking a job search. It is at an early stage: only the project foundation and a welcome page exist so far.

## Run it locally

You need Node.js 22.12 or later in the 22 line, or 24 and later. `.nvmrc` selects version 22, the one used during setup.

```bash
npm ci
npm run dev
```

Then open <http://localhost:3000>.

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
