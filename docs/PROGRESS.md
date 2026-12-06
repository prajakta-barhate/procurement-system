# Progress

This file mirrors the steps in [PLAN.md](PLAN.md) section 7. Features are built **one at a time**, each as a complete slice (DB → API → UI → tests). Update this file after every task. Status key: ✅ done · 🔄 in progress · ⏳ not started.

| Step                         | Assignment requirement       | Status                   |
| ---------------------------- | ---------------------------- | ------------------------ |
| 0. Planning                  | –                            | ✅                       |
| 1. Foundation                | –                            | ✅ (CI run pending push) |
| 2a. Production image (local) | –                            | ✅                       |
| 3. Feature 1                 | Vendor master                | ✅                       |
| 4. Feature 2                 | Item and quantity management | ✅ (awaiting your demo)  |
| 5. Feature 3                 | Purchase requisition         | ⏳                       |
| 6. Feature 4                 | Approval workflow            | ⏳                       |
| 7. Feature 5                 | Purchase order generation    | ⏳                       |
| 8. Feature 6                 | Pending purchase dashboard   | ⏳                       |
| 9. Hardening                 | –                            | ⏳                       |
| 2b. Deploy to Render + Neon  | –                            | ⏳ (after Step 9)        |
| 10. Documentation            | –                            | ⏳                       |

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

- [x] Shared schemas (vendor, list query, GSTIN check character) + role rules shared with the web
- [x] Vendor model, migrations (incl. case-insensitive name sort), seed of 15 vendors (2 inactive)
- [x] Infrastructure: `validate()`, `requireRole()`, pagination helper, duplicate-code 409 handling
- [x] API: list (search, sort, status filter, pages), get, create, update, soft delete + 27 integration tests
- [x] Web: data table, debounced search, URL list state, vendor list / add / edit pages, delete confirmation, role-gated actions + RTL tests
- [x] Read-only vendor details page for every role; view-only hint for roles that cannot edit
- [x] Unsaved-changes guard on the vendor form (Cancel, links, Back, tab close)
- [x] Shared UI pulled out for reuse (page header, button link, details list, access hints, form alert); catalogued in `docs/CODEMAP.md`
- [x] All reusable styles are variants in one file (`components/ui/variants.ts`); new `Alert`, `Card`, `TextLink` components; `ConfirmDialog` can confirm in brand colour (for approvals)
- [x] Test setup fixed: jest-dom matchers are now extended per test file (they went missing once a worker ran more than one file)
- [x] Stage checklist run (2026-12-05): automated ✅ (`npm run verify`; convention check found and fixed 16 gaps: 2 untested pages, home page styles, a styled link, 11 uncatalogued shared files). Manual 1–8 ✅; role walkthrough checked on the API for all 5 roles; 2 "checked in the browser" items and 9 (hand-over) wait for the owner's demo. N/A: 6 money, transactions and workflow (no money, multi-row writes or workflow in this step)
- [x] Demo checked by owner (2026-12-06, go-ahead for Step 4)

## Step 4 — Feature 2: Item and quantity management

- [x] Shared: item schemas, units of measure, 6 categories, `moneySchema` (string, 2 decimals, above zero), quantity rule per unit (whole for counted units, up to 3 decimals for kg/litre/metre)
- [x] Item model + migration (case-insensitive name sort, price > 0 check), seed of 30 items (2 inactive)
- [x] API: list (search, sort incl. price, status and category filters), get, create, update, soft delete + 26 integration tests
- [x] Web: item list (category and status filters, price in ₹), details (with quantity rule), add and edit pages + RTL tests
- [x] Reuse: vendor patterns moved to shared pieces used by both features: `useRecordForm`, `FormActions`, `createRecordApi`, `DeleteRecordDialog`, `RecordStatusBadge`, `RecordActions`, `FilterSelect`, `useMasterDataPermissions`; API `withWriteErrors`, `activeRecord`, `searchFields`
- [x] Convention check now matches full file names and forbids `useForm` in feature code
- [x] Stage checklist run (2026-12-06): automated ✅ (`npm run verify`: 203 tests; convention check caught 16 uncatalogued shared files, now listed). Manual 1–8 ✅: role walkthrough on the live API for all 5 roles; self-review found and fixed category sorting (enum order ≠ label order). 2 "checked in the browser" items and 9 (hand-over) wait for the owner's demo. N/A: transactions and workflow (none in this step)
- [x] Fixed: the Docker dev container still had the packages from its first start, so the form packages added in Step 3 were missing there (error overlay). Restarted it; new `npm run check:dev` makes the running dev server compile every web module, and is part of the stage checklist
- Quantities themselves are entered on requisition lines (Step 5) and received on PO lines (Step 7), using the rules added here.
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
