# Architecture Decision Records

These are short notes on each significant decision and the trade-off it accepts. A decision that changes gets a new entry that supersedes the old one; old entries are not edited away.

---

## ADR-001 — Mock authentication through the `x-user-id` header

**Context:** Real authentication (passwords, sessions, SSO) adds no value to this demonstration prototype, and it would make the live demo harder: demo users would need credentials for five roles.

**Decision:**

- No login. The DB is seeded with users, one or more per role: REQUESTER, APPROVER_MANAGER, APPROVER_FINANCE, PURCHASE_OFFICER, ADMIN.
- A switcher in the header sets the current user, which is stored in localStorage.
- The web sends the current user as `x-user-id` on every request.
- Middleware loads the user and returns 401 if the header is missing or the user is unknown. Every role check happens on the server.

**Consequences:**

- Anyone can impersonate anyone, so this is **not production-safe**.
- Authorisation logic is real and fully tested, though.
- Swapping in real auth (e.g. OIDC + JWT) only changes the `currentUser` middleware.
- This is documented as a deliberate scope decision.

## ADR-002 — Single-service deployment (the API serves the SPA)

**Context:** The free tiers are limited, and demo users need one URL that just works.

**Decision:**

- One multi-stage Docker image. Express serves `/api/*` and the built React app, with an `index.html` fallback for client routes.

**Consequences:**

- One service, one URL, and no CORS issues in production.
- The web and API cannot be scaled or deployed independently. That is acceptable for a prototype.

## ADR-003 — Prisma as the ORM

**Context:** The API needs type-safe DB access, migrations and Decimal support, written quickly and readably.

**Decision:**

- Prisma for the schema, migrations and the client.
- `$transaction` for multi-step writes.
- A small amount of raw SQL only where it is clearly better (the sequence upsert, dashboard aggregates).

**Consequences:**

- Generated types and readable migrations.
- Some aggregate queries are less flexible than raw SQL.
- The extra `prisma generate` build step is handled in Docker and CI.

## ADR-004 — Configurable approval threshold

**Context:** PRs with a total of 50,000 INR or less need Manager approval only. Larger PRs need Manager and then Finance.

**Decision:**

- `APPROVAL_FINANCE_THRESHOLD` env var, default `50000`.
- The rule is "Finance required if `total > threshold`", so exactly 50,000.00 is Manager-only.
- Evaluated against the **server-computed** total when the manager approves.

**Consequences:**

- The threshold can be tuned without a code change, and the boundary is tested explicitly.
- The threshold is not stored per PR, so changing it affects PRs still in flight. This is acceptable and documented.

## ADR-005 — Money as `NUMERIC`, sent as strings

**Context:** Floating-point arithmetic corrupts money values.

**Decision:**

- Money is `NUMERIC(14,2)` and quantities are `NUMERIC(12,3)`.
- The server does arithmetic with `Prisma.Decimal`, rounding half-up to 2 dp per line.
- The API sends these values as strings.
- The web never sums money it will persist. It may show a live estimate while the user edits, but the server's total is authoritative.

**Consequences:**

- Totals are exact. The client parses strings for display only.

## ADR-006 — Document numbering through a sequence table

**Context:** PR-YYYY-NNNN and PO-YYYY-NNNN must be unique, restart each year and be safe under concurrency.

**Decision:**

- A `DocumentSequence(prefix, year, lastValue)` table.
- The row is incremented with an atomic upsert (`… ON CONFLICT DO UPDATE SET lastValue = lastValue + 1 RETURNING lastValue`) inside the same transaction that creates the document.

**Consequences:**

- Race-safe, with no gaps when a transaction rolls back.
- Concurrent creations are briefly serialised on that row. That is fine at this scale.

## ADR-007 — One PR produces exactly one PO

**Context:** Real systems split PRs across vendors or merge them into one PO. That adds a lot of complexity.

**Decision:**

- A PO is generated from exactly one APPROVED PR, for one vendor.
- `PurchaseOrder.requisitionId` is unique.
- Quantities are copied unchanged; only the unit price can be edited.

**Consequences:**

- A simple, demonstrable flow. Splitting and merging are listed as future work.

## ADR-008 — The workflow is a pure transition table in the shared package

**Context:** Status rules must be enforced in one place, and the UI should only offer the actions that are legal.

**Decision:**

- `packages/shared/src/workflow/` defines `(fromStatus, action) → toStatus` tables for PR and PO, and they are unit-tested exhaustively.
- The API applies a transition only through its workflow module, which also checks roles, ownership and the threshold, and writes history in the same transaction.
- The API returns `allowedActions` with each PR so the UI does not re-implement the rules.

**Consequences:**

- A single source of truth. Every illegal transition returns 409 `INVALID_TRANSITION`.

## ADR-009 — Monorepo with npm workspaces

**Context:** The web and API share validation schemas and types.

**Decision:**

- npm workspaces: `apps/web`, `apps/api`, `packages/shared`.
- No extra monorepo tool (Nx, Turborepo).

**Consequences:**

- Zero extra tooling and one install.
- Builds are not cached across tasks. Acceptable at this size.

## ADR-010 — Render (free) + Neon (free)

**Context:** The app needs to be hosted for free and stay reachable while people try the demo.

**Decision:**

- A Render Docker web service on the free plan, described in `render.yaml`.
- Neon serverless Postgres on the free plan.

**Consequences:**

- A free Render service sleeps when idle, so the **first request can take about a minute (cold start)**. Neon may also need a moment to wake.
- This is documented in the README with a "wake it up first" note.

## ADR-011 — Migrations and seed run at container start

**Context:** The Render free plan has no pre-deploy command.

**Decision:**

- The container entrypoint runs `prisma migrate deploy`, then the idempotent seed (it inserts only missing seed rows and never changes existing ones), then starts the server.

**Consequences:**

- Deploys are self-contained and safe to repeat.
- Startup is slightly slower.
- A failing migration stops the service from booting. That is the safe failure mode.

## ADR-012 — Segregation of duties for ADMIN

**Context:** If ADMIN could approve, the approval workflow would be weakened.

**Decision:**

- ADMIN manages master data and can raise PRs and POs, but **cannot approve or reject**.
- Approvals need APPROVER_MANAGER or APPROVER_FINANCE.

**Consequences:**

- The demo needs a user switch to approve, which is easy with the user switcher.
- **Superseded by ADR-014** (owner decision, 2026-12-05).

## ADR-013 — Build one feature at a time as vertical slices

**Context:** The owner wants each assignment requirement developed and checked separately, step by step, while keeping the long-term plan in view.

**Decision:**

- After a shared foundation and deployment skeleton, each of the six features is one step: shared schemas → Prisma model and migration → seed → API and tests → UI and tests.
- Order: vendors → items → requisitions → approvals → purchase orders → dashboard, because each depends on the one before.
- Each step adds only its own tables and migration. The full data model in PLAN.md section 3 stays the target.
- A step starts only after the previous one meets the Definition of Done and the owner has seen its demo.
- This replaces the earlier layer-by-layer phases (all API first, then all UI).

**Consequences:**

- Every step ends with something demonstrable in the browser, and problems surface early.
- There are more migrations (one per feature) instead of one up-front schema. That is normal with Prisma.
- The PR workflow table grows across Steps 5 and 6 instead of being written once.

## ADR-014 — ADMIN may approve and reject (supersedes ADR-012)

**Context:** The owner answered the open question in ADR-012 and chose a simpler demo over strict segregation of duties.

**Decision:**

- ADMIN can approve or reject at **both** steps: the manager step (SUBMITTED) and the finance step (MANAGER_APPROVED).
- The other rules still apply to ADMIN: no one approves a PR they raised, a reject needs a comment, and the ₹50,000 threshold still decides whether a finance step is needed.
- ADMIN sees every pending PR in the approval inbox, except their own.

**Consequences:**

- One user can take a PR from SUBMITTED to APPROVED alone, which weakens the control. This is acceptable for a prototype and is listed in the README under assumptions.
- Tests cover ADMIN at both steps and ADMIN being refused on their own PR.

## ADR-015 — Approved helper packages

**Context:** CLAUDE.md requires approval for packages that are not already listed. The owner approved these on 2026-12-05, on top of the stack named in CLAUDE.md and PLAN.md.

**Decision:** these may be added without asking again:

- Dev tooling: `concurrently`, `tsx`, `typescript-eslint`, `eslint-plugin-react-hooks`, `globals`, `prettier`, `husky`, `lint-staged`, `@commitlint/cli`, `@commitlint/config-conventional`.
- API: `pino-http`, `pino-pretty` (dev only), `@prisma/client` and any Prisma driver adapter the installed Prisma version requires (`@prisma/adapter-pg`, `pg`).
- Web: `@hookform/resolvers`, `@tailwindcss/vite`, `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, Radix UI primitives used by shadcn/ui components.
- Tests: `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `supertest` and its types.

**Consequences:**

- Anything outside this list and the stack in CLAUDE.md still needs the owner's approval first.

## ADR-016 — Toolchain versions and install policy (Step 1)

**Context:** Several tools had new major versions when the project started (December 2026), and npm 11 asks before running install scripts.

**Decision:**

- **TypeScript 6.0**, not 7: typescript-eslint supports `<6.1` only.
- **Prisma 7.10.1, pinned**: npm's `latest` tag points to an 8.0 release candidate. Prisma 7 needs `prisma.config.ts` and a driver adapter, so the API uses `@prisma/adapter-pg` and the client is generated into `apps/api/src/generated` (git-ignored, rebuilt on `npm install`).
- **`effect` overridden to 3.22.6**: the version Prisma's config loader pins has a high-severity ReDoS advisory (GHSA-7589-6fvf-x4pw). 3.22.6 is the patched release on the same major line. `npm audit` is clean.
- **Install scripts allowed only for** `prisma`, `@prisma/engines` and `esbuild` (`allowScripts` in `package.json`). Upgrading them means approving the new version again.
- **The shared package is consumed from source in development** (a `source` export condition for tsx, Vite, Vitest and `tsc --noEmit`) and from `dist` in production builds.

**Consequences:**

- No build step for `packages/shared` during development; `npm run build` builds it first.
- Revisit TypeScript 7 when typescript-eslint supports it, and drop the `effect` override when Prisma updates its dependency.

## ADR-017 — Shared infrastructure is added in the step that first uses it

**Context:** The plan put the `validate()` middleware, `requireRole()` guard, pagination helper, data table and `DocumentSequence` table in Step 1. Nothing in Step 1 uses them, and the Definition of Done forbids unused code.

**Decision:**

- `validate()`, `requireRole()`, the pagination/search/sort helper, Prisma error mapping and the data table arrive in Step 3 (vendors), with their tests.
- `DocumentSequence` arrives in Step 5 (requisitions).
- Docker Compose runs the API and web in one `app` service (`npm run dev`) instead of two, so one `npm ci` fills one shared Linux `node_modules` volume.
- The user switcher is a styled native `<select>`: accessible and easy to test. Radix UI is added with the first dialog.

**Consequences:**

- Every commit contains only code that runs and is tested.
- Step 3 is slightly larger.

## ADR-018 — Build and test locally first; go live after Step 9

**Context:** The plan made a live URL the gate before any feature work. The owner prefers to build and test everything locally first, then deploy.

**Decision:**

- Step 2 is split. **Step 2a** builds the production Docker image and tests it locally with `docker-compose.prod.yml`. **Step 2b** (Render + Neon, `render.yaml`, live checks) runs after Step 9.
- CI builds the production image on every push, so the image keeps working while features are added.

**Consequences:**

- No accounts or hosting are needed until the end.
- Problems specific to Render or Neon (cold starts, connection limits, TLS settings) surface late. Running the exact production image locally keeps that risk small.

## ADR-019 — Production image layout

**Context:** Step 2a builds the image that will run on Render. It must start on an empty database, stay small enough and run without development tools.

**Decision:**

- Multi-stage build on `node:24-alpine`: build everything, install production dependencies for the API and shared package only, then copy only built output into a slim runtime that runs as the `node` user.
- The Prisma CLI is a runtime dependency so the entrypoint can run `prisma migrate deploy`. The seed is compiled with the API (`dist/db/seed.js`) so it runs without `tsx`.
- The image has a Docker `HEALTHCHECK` on `/api/health`. `node` runs as PID 1 through `exec`, so `SIGTERM` reaches the graceful shutdown.
- Express serves `apps/web/dist` when `WEB_DIST_DIR` is set: hashed `/assets` are cached for a year, `index.html` is never cached, and any other GET outside `/api` returns `index.html`.

**Consequences:**

- About 540 MB unpacked, of which about 300 MB is the Prisma CLI and its tooling. Alpine saved about 90 MB over Debian slim. Removing the CLI would need a hand-written migration runner or deleting parts of Prisma's own package. Neither is worth the risk for a prototype.
- CI builds the image on every push, so a change that breaks the image is caught early.

## ADR-020 — Vendor master details (Step 3)

**Context:** Building the first feature fixed several small rules that later features reuse.

**Decision:**

- **Codes are unique forever.** A soft-deleted vendor keeps its code, so a new vendor cannot reuse it (409). This keeps old documents unambiguous.
- **Deleting** sets `deletedAt` and also marks the vendor INACTIVE. Deleted vendors are hidden from lists and lookups and return 404.
- **Name sorting ignores case.** The `name` column uses the ICU root collation (`und-x-icu`), so "alpha" sorts before "Bravo" in development, CI and on Neon alike. Prisma ignores column collations, so the migration is hand-written and causes no drift.
- **GSTINs are checked with their check character**, not just their shape. The algorithm is tested against the GST portal's published sample.
- **List state lives in the URL** (page, search, sort, status), parsed with the same shared schema as the API, so links and the back button keep the view.
- **Duplicate errors come back as field errors** (`details.fieldErrors`), the same shape as validation errors, so forms show them on the field.
- **Role rules are shared constants** (now `MASTER_DATA_MANAGER_ROLES`, `MASTER_DATA_DELETE_ROLES`, see ADR-022): the API enforces them and the web hides actions with the same lists.
- **Every role can read a vendor's full details** on `/vendors/:id` (contact, GSTIN, payment terms, address). The list stays compact; requesters and approvers need the details to check a supplier, so only editing is restricted.

**Consequences:**

- Typing mistakes in GSTINs are caught before saving.
- Reusing a deleted vendor's code needs a new code. Acceptable for a prototype.

## ADR-021 — Reuse catalog and unsaved-changes guard

**Context:** The vendor feature shipped without a details page for read-only roles and without a warning when leaving a form with unsaved changes. Several UI patterns (page titles, button-styled links, role messages) were written inline and would have been copied into every later feature.

**Decision:**

- `docs/CODEMAP.md` lists the project structure and every reusable piece, plus a feature checklist (every role, details page, unsaved changes, confirmations). It is read before building and updated in the same commit as any shared piece. The Definition of Done checks both.
- Forms use `useUnsavedChangesGuard` (React Router's `useBlocker` for in-app navigation, `beforeunload` for closing or reloading the tab) with `UnsavedChangesDialog`. Save-then-navigate runs inside `allowLeavingDuring`, so a successful save never asks.
- Web tests render pages in a data router (`createMemoryRouter`), the same kind as the app, so router hooks behave as in production.
- Updates and soft deletes filter out deleted rows in the same statement as the write, instead of a separate check first, so a concurrent delete cannot slip in between.

**Consequences:** Small up-front cost per shared piece; later features (items, requisitions, orders) get the same look and behaviour for free.

## ADR-022 — Item master details (Step 4)

**Context:** Items are the second master-data feature and the base for requisition and order quantities.

**Decision:**

- **Categories are a fixed enum** (6 values) rather than free text, so the category filter is a dropdown and typos cannot split a category. A new category is a small migration.
- **Items reuse `RecordStatus`** instead of a separate `ItemStatus`, since the meaning (active or inactive) is the same as for vendors.
- **Money is a string end to end** (`moneySchema`: positive, up to 2 decimals). The column is `NUMERIC(12,2)` with a hand-written `CHECK (price > 0)`; the API returns `Decimal.toFixed(2)`; the web formats the string with `Intl` (exact, no float).
- **Quantity precision depends on the unit:** counted units (nos, box, set, pack, ream) take whole numbers; measured units (kg, litre, metre) allow up to 3 decimals (`NUMERIC(12,3)`). The rule lives in `packages/shared/src/quantity.ts` and is shown on the item form and details page; requisition and order lines enforce it from Step 5.
- **One set of master-data roles** (`MASTER_DATA_MANAGER_ROLES`, `MASTER_DATA_DELETE_ROLES`) for vendors and items.
- **Second-feature extraction:** what vendors and items share became shared code instead of a copy: `useRecordForm`, `FormActions`, `createRecordApi`, `DeleteRecordDialog`, `RecordStatusBadge`, `RecordActions`, `FilterSelect` on the web; `withWriteErrors`, `activeRecord`, `searchFields` in the API.

**Consequences:** Vendor code was refactored onto the shared pieces with its tests unchanged and passing. Later features (requisitions, orders) start from these pieces.

## ADR-023 — Purchase requisition details (Step 5)

**Context:** Requisitions are the first document with lines, a number and a status workflow. Orders (Step 7) follow the same shape.

**Decision:**

- **Department comes from the requester**, not from the input, so nobody raises a requisition on another department's budget.
- **Editing replaces all lines** in one transaction (the form always sends every line). Each item may appear once per requisition (unique index); quantities are combined instead.
- **Drafts are lenient, submit is strict.** A draft may be saved without lines. Submit re-checks everything (at least one line, items and vendor still active, required-by not past), since data can change between saving and submitting.
- **Numbers** come from `DocumentSequence` (prefix + year in India time) with one `INSERT … ON CONFLICT … RETURNING` inside the creating transaction: concurrent creates get distinct numbers and a failed create uses none.
- **Status changes** go only through `requisition-workflow.ts`: owner and state-table check, then an update with the old status in the `where`. Of two simultaneous actions one wins and the other gets 409. Only the requester may edit, submit or cancel (also for admins).
- **Totals** are computed by the API with `Decimal` (half-up per line, then summed). The form shows an exact integer-maths estimate while typing (`estimateLineTotal`); the saved page shows the server's figures.
- **Submit happens on the details page**, after a confirmation, so the requisition is always seen as saved (server totals) before it goes for approval.
- **Items or vendors that became inactive** stay in the pickers of an existing draft, labelled inactive, so editing does not silently drop them; submit refuses them.
- **Pages are loaded on first visit** (React Router `lazy`), because the single bundle passed 500 kB as features grew.

**Consequences:** Purchase orders reuse the document-number helper, the workflow-module pattern, `Table`, `useAction` and the status-badge pattern. The approval steps (Step 6) extend the transition table and add history without changing these rules.

## ADR-024 — Multi-select filters in table headers

**Context:** Filter dropdowns above the tables took space and allowed one value each.

**Decision:** Select-type filters live in their column header as a filter icon opening checkboxes (`ColumnFilter`); text search and date ranges stay above the table, with "Clear filters" while any column filter is on. List queries take several values per filter as a comma-separated list (`multiChoiceSchema`), and the API filters with `in`. The requisition "Raised by me" filter became a Requester column filter, which also covers "mine".

**Consequences:** URLs keep the filters (`?status=DRAFT,SUBMITTED`). `FilterSelect` was removed. New lists (orders, approvals) use `ColumnFilter` for their select-type filters.

## ADR-025 — Approval workflow details (Step 6)

**Context:** The plan fixes the states, the threshold and who approves at each step; a few details were open.

**Decision:**

- **Managers approve their own department's requisitions** (the seed has one manager per department). Finance and admins act for every department. Nobody, admins included, approves or rejects their own requisition (ADR-014).
- **Who may act is a shared rule** (`actorRefusal`), used by the API, by `allowedActions` and, through `approvalStepsFor`, by the inbox query, so the three cannot disagree.
- **History is written by the workflow module** in the same transaction as the status change; there is no other way to change a status.
- **`statusChangedAt` and `approvedAt`** are stored on the requisition: the inbox sorts by how long a requisition has waited (in India calendar days), and the dashboard needs the approval date without reading the history.
- **The threshold** is `APPROVAL_FINANCE_THRESHOLD` (default ₹50,000), compared with the server total when the manager approves. Responses carry `needsFinanceApproval` so the web can explain the route without knowing the amount.
- **The seed replays its history through the transition table**, so seeded data always obeys the same rules as the app.
- **One approve/reject dialog** serves the inbox and the requisition page; a reason of at least 5 characters is required to reject.

**Consequences:** Step 7 adds `APPROVED → PO_CREATED` to the same table (history action `PO_CREATE`). A department without a manager can only be approved by an admin.

## ADR-026 — Approval references, named approvers and back links

**Context:** Manual testing showed four gaps: decisions had no reference to quote, nobody could see who a requisition would go to, Back on a requisition opened from Approvals led to the requisitions list, and the seed did not add new sample data to an existing database.

**Decision:**

- **Each approve or reject decision gets an `APR-YYYY-NNNN` number** from the same counter as PR numbers (ADR-006), allocated in the workflow transaction. Submit, resubmit and cancel are not decisions and get none.
- **The requisition detail names the next approvers** (`nextApprovers`: the step and the users holding it; managers of the requisition's department, or finance). Admins can always step in and are not listed. The step comes from the shared table (`nextApproverStep`).
- **The finance threshold is served by `GET /api/approvals/rules`** for the guide, so the web never hard-codes it.
- **Pages remember where they were opened from** in history state (`origin`: path with filters, back label, and that page's own origin). Detail and edit pages use it for Back, Cancel and after saving, falling back to their list; the main menu highlights the section the journey started in. History state is used, not URL parameters, so URLs stay clean and a shared link opens with the default Back.
- **The seed tops up**: it inserts missing seed requisitions with fresh PR numbers, adds history to old seed requisitions still in their seeded status, and numbers past decisions. It never changes anything else, so it stays safe on every start.

**Consequences:** Purchase orders (Step 7) reuse `OriginLink`/`useBackLink`. A department without a manager still relies on an admin; the guide says so.

## ADR-027 — Mock sign-out, no sign-in page

**Context:** The owner asked for a user icon and a sign-out icon, and decided against a sign-in page: the user dropdown in the header stays the only way to pick a demo user.

**Decision:** Signing out is a client-side flag (kept in local storage) that shows a signed-out screen with "Sign in again", which returns as the same user. An ⓘ beside the dropdown explains that it is a prototype provision and that the server still enforces every role rule (ADR-001). The screens do not tell people to switch users.

**Consequences:** No session or password exists to secure; a real deployment replaces the dropdown, the `x-user-id` header and this flag with company sign-in.

## ADR-028 — Purchase orders (Step 7)

**Context:** Step 7 turns approved requisitions into orders and records deliveries. A few rules were not fixed by the plan.

**Decision:**

- **One order per requisition, covering every line** in the approved quantity. Only the unit price may change (the vendor's quote); the server recomputes every total. Splitting a requisition across vendors is out of scope.
- **Raising an order is the requisition's `CREATE_PO` move**, made in the same transaction as the order and its number, so a refused order leaves no PO number used and the requisition still APPROVED.
- **Cancelling an order leaves its requisition PO_CREATED** (superseded by ADR-030). The order shows the reason; re-ordering would need a new requisition. This keeps both state machines one-way.
- **Receiving locks the order row** (`SELECT … FOR UPDATE`) so two receipts at once can never take a line past its ordered quantity. Each receipt adds to the received quantity; there is no receipt-by-receipt history (only the date it became fully received).
- **The printable order is a plain page outside the app layout** printed with the browser, not a generated PDF (no new dependency).

**Consequences:** The dashboard (Step 8) counts open orders with `OPEN_PURCHASE_ORDER_STATUSES` and approved requisitions without an order straight from the requisition status.

## ADR-029 — Pending purchase dashboard (Step 8)

**Context:** Step 8 adds the dashboard. The plan left open who sees it, what the filters mean and how to draw the charts without a chart library.

**Decision:**

- **The dashboard is the start page, for every role.** Its figures are company-wide or per department, nothing personal, and each role gets links to where it acts (approvers to Approvals, purchase officers to New purchase order).
- **One endpoint returns every figure** (`GET /api/dashboard/summary`), computed in the database with `groupBy` and a few small reads; totals are summed on the server as decimals.
- **The date filter means "raised" for requisitions and "ordered" for purchase orders**, the same as on their lists, so a figure and the list it links to agree. The department filter applies to orders through their requisition.
- **"Still to be delivered"** is the remaining quantity × agreed price of each line on open orders, rounded per line.
- **Charts are plain HTML and CSS bars** (no chart dependency): counts by status in workflow order, one hue, the count at each bar's end, value and share on hover or focus and in each bar's accessible name. The colour passed the dataviz palette check.
- **The old Home page and its system status card were removed**; `/api/health` stays for monitoring.

**Consequences:** No trend over time (that would need a time-series form); the pending tables show the five oldest and link to the full, filtered lists.

## ADR-030 — A cancelled order sends its requisition back to approved

**Context:** ADR-028 left a requisition PO_CREATED when its order was cancelled, so an approved need could never be ordered again without raising and approving a new requisition. That is a dead end in the demo and not how purchasing works.

**Decision:**

- **Cancelling an order moves its requisition PO_CREATED → APPROVED** in the same transaction, through the requisition table's new `REOPEN` step (actor: purchasing). The history records `PO_CANCEL` ("Purchase order cancelled, back to approved") with the order number and the reason.
- **`REOPEN` is never offered on the requisition page**: it happens only by cancelling the order (`allowedRequisitionActions` lists only the page's actions).
- **A requisition can have several orders, at most one not cancelled.** The unique keys on `purchase_orders.requisitionId` and `purchase_order_lines.requisitionLineId` became plain indexes. "At most one" is kept by the workflow: an order is raised only from APPROVED, under the requisition's status check, and cancelling is the only way back.
- **The requisition detail returns `purchaseOrders`** (oldest first) instead of one `purchaseOrder`; the page lists each with its status.
- **The seed's cancelled order** now leaves its requisition APPROVED, so the dashboard has 4 approved requisitions waiting for an order.

**Consequences:** An existing database needs the migration (and, for the seed's story, a reseed). Approval decisions are not repeated: the need stays approved.

## ADR-031 — Sample data for a cosmetics manufacturer

**Context:** The owner asked for the demo data to belong to a cosmetics company instead of a generic office.

**Decision:**

- **Departments** are Production, Research and Development, Quality Control, Marketing and Finance (same ids as before, so a browser's chosen demo user stays valid). The purchase officer and the admin sit in Finance.
- **Item categories** are Raw materials, Fragrances, Packaging, Lab supplies, Production consumables and Marketing materials. A migration maps each old category to a new one, so an existing database keeps working.
- **Items, vendors and justifications** are cosmetics ones. Each seed item keeps its position, unit and price, so every requisition total, the exact ₹50,000.00 finance-threshold case and the dashboard figures stay as tested.
- Test fixtures that build their own records (e.g. a test "IT" department) are not seed data and stay generic.

**Consequences:** A database seeded before this change still shows the old names; reset it to see the cosmetics data.

## ADR-032 — Hardening: a browser smoke test, coverage and an accessibility audit

**Context:** Step 9 asks for proof that the whole app works end to end in a browser, a coverage report (project Definition of Done: API services at least 80% line coverage) and no critical accessibility issues on the main pages.

**Decision:**

- **Two dev dependencies, approved by the owner:** `@playwright/test` (browser smoke test) and `@vitest/coverage-v8` (coverage, the same version as Vitest).
- **One happy-path smoke test** (`e2e/smoke.spec.ts`): the purchase officer adds a vendor and an item, a requester raises a requisition above the finance limit, the R&D manager and finance approve it, the purchase officer raises the order and the dashboard's open-order count goes up by one. Codes and the GSTIN are new on every run, so it can run again on the same database; runs go one at a time.
- **It runs against the production image by default** (`http://localhost:8080`, its own database), because it adds records; `E2E_BASE_URL` points it elsewhere. CI builds the image, starts it with its database and runs the smoke test (the `image` job), keeping the Playwright report when it fails.
- **Coverage:** `npm run test:coverage` writes a summary and an HTML report per workspace (`coverage/`). Tests, test data and generated Prisma code are excluded; nothing else is.
- **Accessibility:** an axe-core audit of 19 page states (every list, form, detail, the dashboard, approvals for a manager and finance, the print page, not found) as the matching demo user. The tool ran once outside the repository, so it is not a dependency. It found two issues, both fixed: the user icon's accessible name did not contain its visible initials, and the print page had no main landmark. The rerun found none.

**Consequences:** The smoke test needs the production image running (`docker compose -f docker-compose.prod.yml up --build`). The axe audit is not repeated automatically; adding `@axe-core/playwright` to the smoke test would make it so.

## ADR-033 — A bell for work waiting on the current user

**Context:** The owner asked for a notification symbol at the top with a count, a hover line, a link to the approvals and a reminder on sign-in or reload. The count must stay until the work is done: it is not read/unread.

**Decision:**

- **The badge counts documents waiting for the current user's action**, read from the lists that already exist (no new API, no notification table):
  - managers, finance and admins: their approval inbox, linking to Approvals;
  - the purchase officer: approved requisitions without an order, linking to New purchase order;
  - requesters: their own rejected requisitions, linking to that filtered list.
- **The count only falls when the action is taken.** Opening the bell or the toast does not clear it. It refreshes after every approve, reject, submit, order or cancel (the shared `requisitions` query keys) and when the user changes.
- **Timestamps:** the panel lists the five that have waited longest, each with "Waiting since <date and time> · N days" from the requisition's last status change.
- **Hover and focus** show one line, e.g. "15 requisitions waiting for your approval" (new shared `Tooltip`, from Radix, already a dependency).
- **A toast** ("You have … Please review them.", with Review now) appears once per page load and per user switch when something waits, and closes after 10 seconds or with ×. New shared `Toast`; no toast library.

**Consequences:** Work raised by someone else in another browser shows on the next refresh, window focus or action, not instantly (no push channel). The count is exact; the panel shows at most five.
