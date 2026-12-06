# CLAUDE.md

Procurement Management System is a demonstration prototype. It covers vendors, items, purchase requisitions (PR), approvals, purchase orders (PO) and a dashboard.
Optimise for a working, clean, demonstrable app over feature count. The full plan is in `docs/PLAN.md`.

## Stack

- **Web** (`apps/web`): Vite, React, TypeScript (strict), Tailwind, shadcn/ui, TanStack Query, React Router, React Hook Form + Zod.
- **API** (`apps/api`): Node 24, Express, TypeScript (strict), Prisma, PostgreSQL 16, Zod, pino.
- **Shared** (`packages/shared`): Zod schemas, enums, types and workflow tables, used by BOTH web and API.
- **Tests**: Vitest + Supertest (real test Postgres), Vitest + React Testing Library, Playwright smoke test.
- **Deploy**: a single Docker image (the API serves the SPA) on Render, with Neon Postgres.

## Layout

```
apps/api/src/modules/<feature>/   *.routes.ts → *.controller.ts → *.service.ts
apps/api/src/{config,lib,middleware}/   apps/api/prisma/   apps/api/test/
apps/web/src/features/<feature>/  pages/, components/, api.ts
apps/web/src/components/ui/       shadcn components
packages/shared/src/              enums, schemas/, workflow/, money
docs/                             PLAN, STAGE_CHECKLIST, CODEMAP, DEFINITION_OF_DONE, PROGRESS, DECISIONS
```

## Commands (repo root)

```
npm install
docker compose up              # postgres + api + web, hot reload
npm run dev                    # api + web without Docker (needs DATABASE_URL)
npm run verify                 # every automated gate of the stage checklist
npm run check:dev              # running dev server compiles every web module (restart app after new packages)
npm run lint | typecheck | check:conventions | test | build | format
npm run db:migrate             # prisma migrate dev
npm run db:seed                # idempotent seed
npm run test:e2e               # Playwright smoke
```

## Conventions

- Controllers stay thin: route → `validate(schema)` → controller → service → Prisma. Business rules live in services.
- Validate every input with a schema from `packages/shared`; never duplicate a schema in an app.
- PR/PO status changes happen ONLY through `requisition-workflow.ts` / `purchase-order-workflow.ts`. An illegal transition returns 409 `INVALID_TRANSITION`.
- Errors throw `AppError` subclasses. The central handler returns `{error:{code,message,details}}`.
- Money is `NUMERIC` in the DB, `Prisma.Decimal` in code and a string in JSON. Never use floats, and compute totals on the server.
- Lists paginate on the server (`page`, `pageSize`, `search`, `sortBy` whitelisted, `sortOrder`).
- Mock auth: the current user comes from the `x-user-id` header. Enforce roles on the server.
- No `any`, no unused code, no TODOs, no `console.log`. Prefer small named functions.
- The UI shows loading, empty and error states for every data view.
- Config comes from env only, validated in `apps/api/src/config/env.ts`. Never commit `.env` or secrets.
- Commits use Conventional Commits (enforced by commitlint). Do not push unless asked.
- Ask before adding any dependency not already in `package.json` or approved in docs/DECISIONS.md.

## Reuse first

- Before building anything, read `docs/CODEMAP.md` and reuse what is listed there (page header, data table, search, dialogs, form pieces, unsaved-changes guard, role hints…).
- Anything a second feature would need goes in a shared folder, not a feature folder. Update `docs/CODEMAP.md` in the same commit.
- New work must not change existing behaviour: run the full suite, not only new tests.

## Definition of Done rule

A stage is not done until `docs/STAGE_CHECKLIST.md` passes: `npm run verify` (format, lint, typecheck, conventions, full test suite, build) plus every manual item.

- Run it yourself. Never claim something works without running it.
- Record the result in `docs/PROGRESS.md` and report which items passed.

## After each task

- Update `docs/PROGRESS.md`: tick the task and note anything deferred.
- Update `docs/DECISIONS.md` if a decision or trade-off changed.
- Commit (Conventional Commit). End with what was done, how to verify it in under 2 minutes, and the risks.
