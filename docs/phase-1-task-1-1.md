# Phase 1 — Task 1.1: Initialize the Next.js project

## Status

Approved on 2026-12-22: option A, npm, `src/` and the minimal landing page. Implemented with Next.js 16.5.3 on Node.js 22.24.0. Supported Node.js versions are `^22.12 || >=24.0`, within the ranges of both Next.js 16 and Prisma 7.

## Goal

Create the smallest runnable Next.js foundation for JAT. The task ends when a basic page runs locally and the project passes its initial checks.

## Setup options

| Option | Approach | Trade-off |
|---|---|---|
| A | Generate the standard Next.js starter, then integrate it into the existing repository | Fast, conventional setup with a small review of generated files |
| B | Configure Next.js manually | More learning about configuration, with more setup work and room for mistakes |

**Recommendation — A.** Review the generated files together and preserve the existing documentation and root AGENTS.md. The repository already contains planning files, so do not overwrite them with generated templates.

## Proposed choices

- Use Next.js App Router, TypeScript, React, Tailwind CSS and ESLint.
- Put application source under `src/` and use the standard `@/*` import alias.
- Use npm and commit its lockfile for reproducible installs. pnpm is a reasonable alternative if preferred.
- Keep React Compiler and optional caching features at their ordinary baseline without adding custom configuration for them in this task.
- Use a supported Node.js version compatible with the selected Next.js release and the planned Prisma 7 setup. Record the chosen version during setup.
- Replace the starter landing page with a minimal JAT welcome page. Keep styling simple.

## Scope

1. Check the existing files and local Node.js and npm versions.
2. Generate the starter in a temporary location if needed, then integrate only the required files into the project root.
3. Preserve `docs/` and `AGENTS.md`. Review generated instructions before adding anything to the repository.
4. Add a minimal JAT landing page and document local startup in a README.
5. Run the initial checks and review the resulting changes with the user.

## Outside this task

PostgreSQL and Docker Compose, Prisma, authentication, application features, dashboard, Kanban, automated test frameworks and deployment are separate tasks. Do not install their dependencies yet.

## Acceptance criteria

- The development server starts and the JAT welcome page opens locally.
- TypeScript, Tailwind CSS, App Router and ESLint are configured.
- Type checking, linting and the production build pass.
- The project has a lockfile and clear local startup instructions.
- Existing planning documents and AGENTS.md remain intact.
- No product features or unrelated infrastructure are introduced.

## Approval requested

Approve option A, npm, `src/` and the minimal landing page, or specify changes before implementation.

## Reference

[Next.js installation guide](https://nextjs.org/docs/app/getting-started/installation)
