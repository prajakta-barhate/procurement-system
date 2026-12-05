# Definition of Done

A task or the project is "done" only when **every** item in the relevant list is true. Each item has been **verified by running it**, not assumed.

---

## A. Per-task Definition of Done

### Build and quality

- [ ] Code compiles with strict TypeScript (`npm run typecheck`).
- [ ] `npm run lint` and `npm run format:check` are clean.
- [ ] Code quality:
  - [ ] No `any` and no unused code or exports.
  - [ ] No leftover `TODO`/`FIXME`, `console.log` or commented-out code.
  - [ ] No `eslint-disable` without a one-line justification.
- [ ] Small, readable functions with clear names; no clever one-liners where a named step is clearer.

### API

- [ ] Every input (body, params, query) is validated with a **shared Zod schema** from `packages/shared`.
- [ ] Controllers are thin (route → validation → service → Prisma). Business rules live in services.
- [ ] Authorisation is enforced on the server, never only in the UI.
- [ ] Errors use the envelope `{ error: { code, message, details } }` with the correct HTTP status. No stack traces or Prisma internals leak.
- [ ] Every write that touches more than one row or table runs in a single DB transaction.
- [ ] Every money value is a Decimal, never a JS float. Every total is computed on the server.
- [ ] List endpoints:
  - [ ] Paginate on the server.
  - [ ] Whitelist the `sortBy` fields.
  - [ ] Avoid N+1 queries (use `include`/`select`).
- [ ] PR/PO status changes go **only** through the workflow modules.
- [ ] A schema change ships with its committed Prisma migration.
- [ ] Logs carry no secrets or PII.

### Tests

- [ ] Business rules are covered by tests, including the **failure paths** (400/401/403/404/409), not only the happy path.
- [ ] Tests are deterministic and isolated: the DB is truncated between tests, there are no order dependencies and no real clock dependencies (time is injected or frozen).
- [ ] `npm run test` passes locally.

### Web

- [ ] The UI handles **loading, empty and error** states, and the error state offers a retry.
- [ ] Forms:
  - [ ] Validated with the same shared Zod schema.
  - [ ] Show server validation errors next to the field.
  - [ ] Disable submit while pending.
- [ ] Accessible: every input has a label, focus is visible, everything works from the keyboard and dialogs trap focus.
- [ ] Role-gated actions are hidden for users who cannot perform them, and read-only users get a hint (`ViewOnlyHint`) and a read-only details view.
- [ ] Every create/edit form asks before unsaved changes are thrown away (`useUnsavedChangesGuard`).
- [ ] Every destructive action asks for confirmation (`ConfirmDialog`).
- [ ] Shared pieces from `docs/CODEMAP.md` are reused; nothing in it is duplicated in a feature.

### Reuse and regressions

- [ ] `docs/CODEMAP.md` was checked before building and is updated for any new or changed reusable piece.
- [ ] The full suite (`npm run test`) passes, not only the new tests, so existing features are unaffected.

### Hygiene

- [ ] No secrets committed: `.env` is ignored and new variables are added to `.env.example` and README.
- [ ] `docs/PROGRESS.md` is updated, and `docs/DECISIONS.md` too if a decision changed.
- [ ] At least one Conventional Commit (`feat:`, `fix:`, `test:`, `docs:`, `chore:` …) with a focused scope, and the pre-commit hooks pass.

---

## B. Project Definition of Done

### Runs anywhere

- [ ] From a fresh clone, `cp .env.example .env && docker compose up` gives a working app with seeded data.
- [ ] The documented no-Docker path (local Postgres + `npm run dev`) works.
- [ ] Config comes only from env vars, validated with Zod at boot (fail fast with a clear message).

### Quality gates

- [ ] `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build` all pass from the repo root.
- [ ] CI (GitHub Actions) is green on `main`: install, lint, typecheck, test against a Postgres service, build.
- [ ] A coverage report is generated, with API services at least 80% line coverage.
- [ ] The Playwright happy-path smoke test passes.

### Functional (verified on the live URL)

- [ ] App deployed on Render + Neon; `/api/health` returns `200` with `db: "up"`.
- [ ] Full happy path works live:
  1. Create a vendor and items.
  2. Raise a PR.
  3. Approve it (manager, plus finance if the PR is over the threshold).
  4. Generate a PO.
  5. Receive goods.
  6. Check the dashboard reflects every step.
- [ ] Illegal actions are refused with clear messages: approving your own PR, using an inactive vendor, an illegal transition, or rejecting without a comment.
- [ ] Seed data is realistic (Indian vendors, INR, valid GSTINs) and covers every status, so no screen is empty. The seed is idempotent.
- [ ] The printable PO renders cleanly in the browser's print preview.

### Production readiness (prototype level)

- [ ] The production image is multi-stage, runs as non-root, has no dev dependencies and has a sensible size.
- [ ] Render's health check is wired to `/api/health`.
- [ ] Migrations run automatically on deploy, and the deploy is safe to repeat.
- [ ] Security headers (helmet) are set, CORS is restricted, JSON bodies have a size limit, and the server shuts down gracefully.
- [ ] No critical issues in an axe/Lighthouse accessibility check on the main pages.

### Documentation and history

- [ ] README is complete. It covers:
  - [ ] Live link and cold-start note.
  - [ ] Features, stack and architecture.
  - [ ] ER and state diagrams.
  - [ ] Setup with and without Docker, env vars and scripts.
  - [ ] Testing and deployment.
  - [ ] Demo users and roles.
  - [ ] Assumptions, out-of-scope items and future improvements.
- [ ] `docs/DECISIONS.md` explains each major trade-off, including mock auth.
- [ ] Git history is a readable sequence of small Conventional Commits with no "wip"/"fix stuff" commits and no secrets anywhere in history.
