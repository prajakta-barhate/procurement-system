# Definition of Done

A task or the project is "done" only when **every** item in the relevant list is true. Each item has been **verified by running it**, not assumed.

---

## A. Per-stage Definition of Done

The per-stage list lives in **[STAGE_CHECKLIST.md](STAGE_CHECKLIST.md)**: `npm run verify` (automated) plus the manual items (reuse, styles, every role, screens, accessibility, API, self-review, docs, hand-over). Run it after every stage and record the result in `docs/PROGRESS.md`.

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
