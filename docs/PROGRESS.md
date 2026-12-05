# Progress

This file mirrors the steps in [PLAN.md](PLAN.md) section 7. Features are built **one at a time**, each as a complete slice (DB → API → UI → tests). Update this file after every task. Status key: ✅ done · 🔄 in progress · ⏳ not started.

| Step                         | Assignment requirement       | Status                   |
| ---------------------------- | ---------------------------- | ------------------------ |
| 0. Planning                  | –                            | ✅                       |
| 1. Foundation                | –                            | ✅ (CI run pending push) |
| 2a. Production image (local) | –                            | ✅                       |
| 3. Feature 1                 | Vendor master                | ⏳                       |
| 4. Feature 2                 | Item and quantity management | ⏳                       |
| 5. Feature 3                 | Purchase requisition         | ⏳                       |
| 6. Feature 4                 | Approval workflow            | ⏳                       |
| 7. Feature 5                 | Purchase order generation    | ⏳                       |
| 8. Feature 6                 | Pending purchase dashboard   | ⏳                       |
| 9. Hardening                 | –                            | ⏳                       |
| 2b. Deploy to Render + Neon  | –                            | ⏳ (after Step 9)        |
| 10. Documentation            | –                            | ⏳                       |

---------------------- | ---------------------------- | ------ |
| 0. Planning | – | ✅ |
| 1. Foundation | – | 🔄 |
| 2. Deployment skeleton | – | ⏳ |
| 3. Feature 1 | Vendor master | ⏳ |
| 4. Feature 2 | Item and quantity management | ⏳ |
| 5. Feature 3 | Purchase requisition | ⏳ |
| 6. Feature 4 | Approval workflow | ⏳ |
| 7. Feature 5 | Purchase order generation | ⏳ |
| 8. Feature 6 | Pending purchase dashboard | ⏳ |
| 9. Hardening | – | ⏳ |
| 10. Documentation | – | ⏳ |

---

## Step 0 — Planning

- [x] docs/PLAN.md: architecture, folder structure, ER + state diagrams, endpoints, routes, steps
- [x] docs/DEFINITION_OF_DONE.md: per-task and project levels
- [x] CLAUDE.md
- [x] docs/PROGRESS.md
- [x] docs/DECISIONS.md
- [x] Plan reorganised into one-feature-at-a-time steps (ADR-013)
- [x] Open questions answered by the owner (ADR-014, ADR-015)

## Step 1 — Foundation

- [x] Root workspaces, `engines`, `.nvmrc`, root scripts
- [x] `tsconfig.base.json` + per-workspace tsconfigs
- [x] ESLint flat config + Prettier
- [x] `.editorconfig`, `.gitignore`, `.env.example`, VS Code settings and extensions
- [x] Husky + lint-staged + commitlint
- [x] docker-compose (postgres with dev + test DBs; one `app` service for API + web; hot reload)
- [x] API skeleton: env, logger, error handler, `/api/health`
- [x] Prisma base: Department, User + migration + seed (5 departments, 7 users)
- [x] Mock auth (`x-user-id`), `GET /api/users`, `GET /api/users/me`
- [x] Test DB setup (migrate, truncate, factories)
- [x] Web shell: layout, navigation, user switcher, API client, loading/error states
- [x] GitHub Actions CI workflow written
- [ ] CI green on GitHub (needs a push; not pushed yet)
- Deferred to first use (ADR-017): `validate()`, `requireRole()`, pagination helper, data table → Step 3; `DocumentSequence` → Step 5.

## Step 2a — Production image, tested locally

- [x] Multi-stage Dockerfile + .dockerignore
- [x] API serves the SPA
- [x] Entrypoint: migrate → seed → start
- [x] docker-compose.prod.yml on localhost:8080
- [x] CI builds the image
- Image: about 540 MB unpacked on Alpine; most of it is the Prisma CLI needed for start-up migrations (ADR-019).

## Step 3 — Feature 1: Vendor master

- [ ] Shared schemas + Vendor model, migration, seed
- [ ] API + tests
- [ ] Web list and form + tests
- [ ] Demo checked by owner

## Step 4 — Feature 2: Item and quantity management

- [ ] Shared schemas + Item model, migration, seed
- [ ] API + tests
- [ ] Web list and form + tests
- [ ] Demo checked by owner

## Step 5 — Feature 3: Purchase requisition

- [ ] Shared schemas + workflow table (draft, submit, cancel)
- [ ] PR models, migration, numbering, seed
- [ ] API + tests
- [ ] Web form with line items, list, detail + tests
- [ ] Demo checked by owner

## Step 6 — Feature 4: Approval workflow

- [ ] Workflow table: approve, reject, resubmit, threshold
- [ ] ApprovalAction model + history
- [ ] API: approve, reject, inbox + tests
- [ ] Web inbox, dialogs, timeline + tests
- [ ] Demo checked by owner

## Step 7 — Feature 5: Purchase order generation

- [ ] Shared schemas + PO workflow table
- [ ] PO models, migration, numbering, seed
- [ ] API: generate, receive, cancel + tests
- [ ] Web generate, list, detail, receive, print
- [ ] Demo checked by owner

## Step 8 — Feature 6: Pending purchase dashboard

- [ ] Summary API + filters + tests
- [ ] Web KPIs, charts, pending tables, filters
- [ ] Demo checked by owner

## Step 9 — Hardening

- [ ] Playwright happy-path smoke
- [ ] Accessibility and empty/error state pass
- [ ] Seed polish

## Step 2b — Deploy to Render + Neon

- [ ] render.yaml
- [ ] Neon + Render steps; live `/api/health` confirmed
- [ ] Live happy path verified

## Step 10 — Documentation

- [ ] README complete

---

## Notes / deferred

- Local environment (checked 2026-12-05): Node 26.14, npm 11.21, Git, GitHub CLI (logged in) and Docker 29.10. Docker Desktop must be running for the database and the API tests.
- Coverage report (project DoD B) is not set up yet; planned for Step 9.
