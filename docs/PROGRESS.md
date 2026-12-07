# Progress

This file mirrors the steps in [PLAN.md](PLAN.md) section 7. Features are built **one at a time**, each as a complete slice (DB → API → UI → tests). Update this file after every task. Status key: ✅ done · 🔄 in progress · ⏳ not started.

| Step                         | Assignment requirement       | Status                   |
| ---------------------------- | ---------------------------- | ------------------------ |
| 0. Planning                  | –                            | ✅                       |
| 1. Foundation                | –                            | ✅ (CI run pending push) |
| 2a. Production image (local) | –                            | ✅                       |
| 3. Feature 1                 | Vendor master                | ✅                       |
| 4. Feature 2                 | Item and quantity management | ✅ (awaiting your demo)  |
| 5. Feature 3                 | Purchase requisition         | ✅ (awaiting your demo)  |
| 6. Feature 4                 | Approval workflow            | ✅ (awaiting your demo)  |
| 7. Feature 5                 | Purchase order generation    | ✅ (awaiting your demo)  |
| 8. Feature 6                 | Pending purchase dashboard   | ✅ (awaiting your demo)  |
| 9. Hardening                 | –                            | ✅                       |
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
- [x] Demo checked by owner (2026-12-06, go-ahead for Step 5)

## Step 5 — Feature 3: Purchase requisition

- [x] Shared: requisition schemas (input, form with per-line unit, summary, detail with `allowedActions`, list query), workflow table (draft → submitted / cancelled, owner-only), IST business dates, `quantitySchema`, exact on-screen estimates (`estimateLineTotal`, `addMoney`)
- [x] PR models, migration (check constraints on amounts and quantities), yearly PR-YYYY-NNNN numbering from `DocumentSequence`, seed of 9 PRs (DRAFT 3, SUBMITTED 4, CANCELLED 2; one total exactly ₹50,000.00)
- [x] API: create, list (mine, status, department, raised from/to, search, sort by total), details, edit (lines replaced), submit, cancel; department from the requester; inactive or deleted items and vendors → 409; past date or fractional count → 400 on the field; status changes only through `requisition-workflow.ts` + 21 Supertest tests (concurrent numbering, concurrent submits)
- [x] Web: list with filters, details with lines and server total, Submit and Cancel through confirmation dialogs, create and edit form with dynamic lines (item picker prefills unit and price, live exact estimate), unsaved-changes guard + 25 RTL tests
- [x] Reuse: new shared `Table` (DataTable now builds on it), `DateRangeFilter`, `RequisitionStatusBadge`, `mutedTextVariants`, badge tones blue and amber, `FormField labelHidden`, `createRecordApi` list schema and `useAction`, `useActiveItems` / `useActiveVendors`; `useRecordForm` maps nested server errors (`lines.0.quantity`)
- [x] Performance: pages load on first visit (main bundle 697 → 498 kB, 211 → 154 kB gzipped; the size warning is gone); forms re-render on every keystroke only when a hint depends on the values; line totals re-render per line; requisition lists use one query with line counts (no N+1)
- [x] Stage checklist run (2026-12-06): automated ✅ (`npm run verify`: 296 tests: shared 94, API 106, web 96; `npm run check:dev`: 71 modules). Manual 1, 3, 4, 6, 7, 8 ✅: live API walkthrough (officer create → 403; another requester sees no actions and submit → 403; owner submit → SUBMITTED; edit after submit → 409 INVALID_TRANSITION). Self-review fixes: no Submit button for a draft without lines; inactive items and vendors kept in the pickers when editing; dates shown in India time. Browser look-and-feel and keyboard pass (2, 5) wait for the owner's demo
- [x] Demo checked by owner (2026-12-06, go-ahead for Step 6)

## Step 6 — Feature 4: Approval workflow

- [x] Workflow table: manager approve (to MANAGER_APPROVED above the threshold, else APPROVED), finance approve, reject (reason required), resubmit; actor rules (owner; managers for their own department; finance; admin at both steps; nobody on their own); inbox scope derived from the same table (`approvalStepsFor`) + unit tests for every legal and illegal move
- [x] `ApprovalAction` model + migration (`statusChangedAt`, `approvedAt` on requisitions); every transition writes history in the same transaction
- [x] API: `POST /requisitions/:id/approve` and `/reject`, `GET /approvals/inbox` (oldest first, days waited, status/department/search filters); `APPROVAL_FINANCE_THRESHOLD` (default 50000) + 19 Supertest tests (₹50,000.00 vs ₹50,000.01, departments, self-approval, admin, concurrent approvals, reject reason, resubmit, inbox per role)
- [x] Web: Approvals inbox (nav for approvers only) with Approve/Reject on each row; approve/reject dialog (reason required to reject) shared with the requisition page; requisition page shows the approval route, the history timeline, why it was rejected and "Resubmit for approval" + RTL tests
- [x] Seed: 8 more requisitions (MANAGER_APPROVED 3, APPROVED 3, REJECTED 2); the history of all 17 is replayed through the workflow table, so it always matches the status and threshold
- [x] Reuse: shared `Timeline`, `useShowNotice`, `ConfirmDialog` children, `createRecordApi.useListAt`, `useAction` with a body, `formatDateTime`, `businessDaysBetween`; API `requisition-records.ts` shared by requisitions and the inbox
- [x] Stage checklist run (2026-12-06): automated ✅ (`npm run verify`: 388 tests: shared 139, API 131, web 118; `npm run check:dev`: 77 modules). Manual 1, 3, 4, 6, 7, 8 ✅: live walkthrough as the demo users: ₹60,000 Priya → Kavita → Neha → APPROVED (Rohan, other department, 403; Neha before the manager 403); ₹20,000 needs Kavita only; reject without a reason 400, with a reason REJECTED, Priya edits and resubmits; self-approval 403; inbox 403 for requesters. Self-review fixes: a stray relation added by `prisma format` caught and removed before committing the migration; rejection banner punctuation. Browser look-and-feel and keyboard pass (2, 5) wait for the owner's demo
- [x] Follow-up for manual testing (2026-12-06, owner's requests):
  - Seed now **tops up** instead of filling only an empty table: missing sample requisitions are added with the next PR numbers, seed requisitions from before Step 6 get their history, past decisions get APR numbers. `seedDatabase` moved to `seed-runner.ts` and is tested against the test DB. Dev DB topped up (no reset, nothing deleted)
  - More data: 7 more demo users (a second IT and Operations manager, a second finance approver, a requester and a manager for Administration and HR); 67 seed requisitions, about 15 waiting for each of the IT managers, Operations managers and finance; decisions spread across the approvers
  - **APR numbers**: each approve/reject decision gets `APR-YYYY-NNNN` (shown in the history and in the notice after deciding)
  - **Who approves next** is named on the requisition page (`nextApprovers`), in the submit dialog, in the history ("Waiting for manager approval by …") and in a hint that tells an approver whether it waits for them or for someone else
  - **"How approvals work" drawer** (ⓘ beside the Approvals title): the journey, what each role may do, who approves for each department; `GET /api/approvals/rules` gives the finance threshold
  - **Back links follow where a page was opened from** (Approvals → requisition → item → Back → Back returns to Approvals with its filters), and the menu keeps the starting section highlighted; list filters are kept on the way back
  - `npm run verify` ✅ 419 tests (shared 146, API 143, web 130); `npm run check:dev` ✅ 83 modules; live API checked as Kavita, Sameer, Rohan, Neha, Farhan, Anita and Priya (Approve/Reject offered only to those who may decide)
- [x] Header follow-up (2026-12-06): ⓘ beside the user dropdown opens a "Demo users" drawer (the dropdown is a prototype provision; what a real deployment would do; users by role); user icon with the signed-in user's details; sign-out icon → signed-out screen with "Sign in again" (kept across reloads). On-screen hints about switching users removed. No sign-in page (owner's decision)
- [ ] Demo checked by owner

## Step 7 — Feature 5: Purchase order generation

- [x] Shared: `PurchaseOrderStatus` (Issued, Partly received, Received, Cancelled), PO workflow table (receive in part or in full; cancel only before anything arrives; purchase officers and admins), the requisition's `CREATE_PO` move (APPROVED → PO_CREATED), create/receive/cancel/list schemas + unit tests
- [x] `PurchaseOrder`, `PurchaseOrderLine` models + migration; PO-YYYY-NNNN numbering from the shared counter, allocated inside the creating transaction
- [x] API: `POST /purchase-orders` (every requisition line once, at an agreed price; active vendor; delivery date not in the past; PR → PO_CREATED in the same transaction), `GET` list (status, vendor, dates, search) and detail, `POST /:id/receive` (row lock, never more than remains, fractions only for fractional units), `POST /:id/cancel` (reason required) + 14 Supertest tests (rollback keeps numbers, numbering, 403/409, inactive vendor, over-receipt, concurrent receipts)
- [x] Seed: 8 PO_CREATED requisitions with their orders (ISSUED 3, PARTIALLY_RECEIVED 2, RECEIVED 2, CANCELLED 1), active vendors only; dev DB topped up
- [x] Web: "Purchase orders" in the menu; list (filters, search, received %); new order = pick an approved requisition, then vendor (preferred one prefilled), delivery date, notes and agreed prices with a live total; detail with Receive goods (per line, prefilled with what remains, server errors on their line) and Cancel order (reason); printable order without the app's header; requisition page gets "Create purchase order", a link to its order and "Waiting for delivery on PO-…" + RTL tests
- [x] Stage checklist run (2026-12-06): automated ✅ (`npm run verify`: 479 tests: shared 170, API 159, web 150; `npm run check:dev`: 96 modules). Live API as Vikram (purchase officer) and Priya (requester): PR-2026-0014 ordered as PO-2026-0009 (201, total equals the PR's), Priya 403, ordering again 409, over-receipt 400 on `lines.0.quantity`, full receipt → RECEIVED, cancel after a receipt 409, Priya can read the list. Browser look-and-feel, printing and keyboard pass wait for the owner's demo
- [ ] Demo checked by owner

- [x] Follow-up (2026-12-06, owner's go-ahead on the Step 7 risks):
  - The order list's vendor filter offers every vendor, inactive ones marked
  - Seed delivery dates count from today: open orders are due ahead, one is overdue
  - **A cancelled order sends its requisition back to approved** (ADR-030), so it can be ordered again; the requisition page lists all its orders; migration `20261206170000_allow_reordering_after_cancel`
  - Delivery-by-delivery history stays out of scope (README, "Known limits and next steps")

## Step 8 — Feature 6: Pending purchase dashboard

- [x] Shared `dashboardQuerySchema` (from/to, department; end before start refused on `to`) and `dashboardSummarySchema`; `amountSchema` for totals that may be 0.00 + unit tests
- [x] API: `GET /api/dashboard/summary` for every signed-in role: requisitions and orders by status (every status, zeros included, in workflow order), awaiting approval, approved without an order and open orders (count, value, the 5 oldest), and the value still to be delivered; requisitions filtered by date raised, orders by order date, both by department. `lib/date-range.ts` now shared by the requisition and order lists. 6 Supertest tests against the seed's known figures (57 awaiting = ₹32,67,031.00; 3 approved, not ordered; 5 open orders, ₹1,81,350.00 to deliver), department and date filters, 400, 401
- [x] Web: the dashboard is the start page ("Dashboard" in the menu replaces Home): four stat tiles (links go to Approvals or New purchase order for those who act, else to the filtered list), requisitions and orders by status as single-hue bars (each bar links to the filtered list; hover or focus shows value and share), three tables of the oldest pending documents (overdue deliveries marked), department and date filters kept in the URL and carried into the links; figures refetched on every visit + RTL tests. Colours checked with the dataviz palette validator (brand blue on white passes)
- [x] Header fix (2026-12-06, owner's report): with six menu items the user controls wrapped to a second line on the left for some users. The header now has two rows: name and user controls (always top right) above the menu, which scrolls sideways on narrow screens; the user dropdown can shrink and its "Acting as" label is visually hidden on phones (kept for screen readers)
- [x] Stage checklist run (2026-12-06): automated ✅ (`npm run verify`: 503 tests: shared 177, API 171, web 155; `npm run check:dev`: 99 modules). Live API as Priya: figures match the dev data (includes the order raised during the Step 7 check), bad range 400, no user 401. Browser look-and-feel, chart hover and keyboard pass wait for the owner's demo
- [ ] Demo checked by owner

- [x] Sample data rethemed for a cosmetics manufacturer (2026-12-07, owner's request, ADR-031): departments, item categories (migration `20261207090000_cosmetics_item_categories`), items, vendors and justifications; totals unchanged

## Step 9 — Hardening

- [x] Playwright happy-path smoke (`npm run test:e2e`, ADR-032): vendor and item → requisition above the finance limit → manager and finance approve → purchase order → dashboard count; passes twice in a row on the same database; CI runs it against the production image
- [x] Accessibility pass: axe-core audit of 19 page states, no violations after two fixes (user icon name, print page landmark); keyboard and focus come from the shared Radix dialogs and visible focus outlines
- [x] Empty/error state audit: every list uses `DataTable` (loading, empty, error with retry); every detail, edit and print page has loading and error states; the requisition form shows loading while items and vendors load
- [x] Seed polish: cosmetics data (ADR-031) and delivery dates counted from today
- [x] Coverage report (`npm run test:coverage`): shared 97.5% statements, API 95.3% statements and 97% lines, web 89.1% statements

## Follow-ups after Step 9 (2026-12-07, owner's requests)

- [x] Dashboard requisition tables show the requester
- [x] A rejected requisition names who must fix it (only the requester can edit and resubmit)
- [x] Header bell (ADR-033): count of work waiting for the current user, hover summary, panel with when each started waiting, link to Approvals (or the role's list), reminder toast on load and user switch
- [ ] Flow gaps found in review, awaiting the owner's choice: cancel a rejected requisition; close a partly delivered order short; withdraw a submitted requisition; cancel an approved one before ordering

## Step 2b — Deploy to Render + Neon

- [ ] render.yaml
- [ ] Neon + Render steps; live `/api/health` confirmed
- [ ] Live happy path verified

## Step 10 — Documentation

- [ ] README complete

---

## Notes / deferred

- Local environment (checked 2026-12-05): Node 26.14, npm 11.21, Git, GitHub CLI (logged in) and Docker 29.10. Docker Desktop must be running for the database and the API tests.
- Step 5: the requisition department filter lists the departments of the demo users (there is no departments endpoint yet). The item and vendor pickers load up to 100 active records each; a searchable picker is needed beyond that.
- Step 5 follow-up (2026-12-06): select-type list filters moved into the table headers as multi-select `ColumnFilter`s on vendors (status, payment terms, new), items (category, status) and requisitions (status, department, requester; replaces "Raised by me"); search and dates stay on top with "Clear filters". API filters accept several values (`multiChoiceSchema`). `npm run verify` ✅ 312 tests; `check:dev` ✅; live API checked
- Step 6: the seed tops up an existing database (see the Step 6 follow-up); a reset is no longer needed. Test requisitions PR-2026-0010 to 0013 from the Step 5/6 walkthroughs remain in the dev database (PR-2026-0010 has no history: it was submitted before history existed).
- Step 9: the dev database was reset on 2026-12-07 after the first smoke runs (made against the dev server) left test records in it; the smoke test now runs against the production image.
