# Progress

This file mirrors the phases in [PLAN.md](PLAN.md). Update it after every task. Status key: ✅ done · 🔄 in progress · ⏳ not started.

| Phase | Status |
|---|---|
| 0. Planning | 🔄 awaiting owner approval |
| 1. Repo scaffold and tooling | ⏳ |
| 2. Docker and database | ⏳ |
| 3. Deployment skeleton | ⏳ |
| 4. API: vendors and items | ⏳ |
| 5. API: requisitions and approvals | ⏳ |
| 6. API: purchase orders and dashboard | ⏳ |
| 7. Web: shell, vendors, items | ⏳ |
| 8. Web: requisitions and approvals | ⏳ |
| 9. Web: purchase orders and dashboard | ⏳ |
| 10. Hardening | ⏳ |
| 11. Documentation | ⏳ |

---

## Phase 0 — Planning
- [x] docs/PLAN.md: architecture, folder structure, ER + state diagrams, endpoints, routes, phases
- [x] docs/DEFINITION_OF_DONE.md: per-task and project levels
- [x] CLAUDE.md
- [x] docs/PROGRESS.md
- [x] docs/DECISIONS.md
- [ ] Open questions answered by the owner

## Phase 1 — Repo scaffold and tooling
- [ ] Root workspaces, `engines`, `.nvmrc`, root scripts
- [ ] `tsconfig.base.json` + per-workspace tsconfigs
- [ ] ESLint flat config + Prettier
- [ ] `.editorconfig`, `.gitignore`, `.env.example`, VS Code settings and extensions
- [ ] Husky + lint-staged + commitlint
- [ ] Empty api/web/shared that lint, typecheck, test and build
- [ ] GitHub Actions CI

## Phase 2 — Docker and database
- [ ] docker-compose (postgres, api, web; hot reload)
- [ ] Prisma schema + first migration
- [ ] Idempotent seed with realistic Indian data
- [ ] Test DB setup (migrate, truncate, factories)

## Phase 3 — Deployment skeleton
- [ ] Multi-stage Dockerfile + .dockerignore
- [ ] API serves the SPA; `/api/health` checks the DB
- [ ] render.yaml
- [ ] Neon + Render steps; live `/api/health` confirmed

## Phase 4 — API: vendors and items
- [ ] Shared schemas
- [ ] Pagination/search/sort helper
- [ ] Vendor CRUD + soft delete + tests
- [ ] Item CRUD + soft delete + tests

## Phase 5 — API: requisitions and approval workflow
- [ ] Shared workflow table + unit tests
- [ ] PR create/edit with server totals and rules
- [ ] Submit, resubmit, cancel, approve, reject, no self-approval, threshold
- [ ] Approval history + inbox
- [ ] Integration tests for every transition and rule

## Phase 6 — API: purchase orders and dashboard
- [ ] PO generation transaction + numbering
- [ ] Receive and cancel
- [ ] Dashboard summary + filters
- [ ] Tests

## Phase 7 — Web: shell, vendors, items
- [ ] Tailwind + shadcn, layout, navigation, user switcher, API client
- [ ] Server-paginated data table
- [ ] Vendor and item pages + RTL tests

## Phase 8 — Web: requisitions and approvals
- [ ] PR form with dynamic lines
- [ ] PR list, detail, history timeline
- [ ] Approval inbox + dialogs + RTL tests

## Phase 9 — Web: purchase orders and dashboard
- [ ] Generate PO, PO list, detail, receive, print
- [ ] Dashboard KPIs, charts, tables, filters

## Phase 10 — Hardening
- [ ] Playwright happy-path smoke
- [ ] Accessibility and empty/error state pass
- [ ] Seed polish, final deploy, live happy path verified

## Phase 11 — Documentation
- [ ] README complete

---

## Notes / deferred
- Local environment: Docker Desktop and Node 24 still need installing on the dev machine (found Node 22.16 and no Docker). Both are required before Phase 2 tests can run locally.
