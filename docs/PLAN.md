# Project Plan — Procurement Management System

A working prototype of a procurement system. It covers the vendor master, purchase requisitions (PR), item and quantity management, a multi-level approval workflow, purchase order (PO) generation and a pending-purchase dashboard.

Stack: React + Node.js + PostgreSQL, organised as a TypeScript monorepo.

---

## 1. Architecture overview

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA<br/>(Vite, TanStack Query,<br/>React Router, RHF + Zod)"]
  end
  subgraph "Render web service (single Docker container)"
    API["Express API<br/>/api/*"]
    STATIC["Static SPA assets<br/>+ history fallback"]
  end
  DB[("PostgreSQL 16<br/>(Neon)")]
  SHARED["packages/shared<br/>Zod schemas, enums,<br/>types, workflow table"]

  SPA -- "fetch /api + x-user-id" --> API
  SPA -. served by .-> STATIC
  API -- Prisma --> DB
  SHARED -. imported by .-> SPA
  SHARED -. imported by .-> API
```

### Workspaces
| Workspace | Purpose |
|---|---|
| `apps/web` | Vite + React + TS SPA. Uses Tailwind and shadcn/ui. TanStack Query handles server state and React Hook Form + Zod handles forms. |
| `apps/api` | Express + TS REST API. Uses Prisma, pino logging and Zod validation. |
| `packages/shared` | Zod schemas (the single source of truth for request validation), enums, DTO types, money helpers and the PR/PO state-transition tables. |

### API request pipeline
```
route → currentUser (x-user-id) → requireRole(...) → validate(zodSchema) → controller (thin) → service (rules, transactions) → Prisma
                                                                                             ↘ errors → errorHandler → {error:{code,message,details}}
```

### Cross-cutting conventions
- **Error envelope:** `{ "error": { "code": string, "message": string, "details"?: unknown } }`.

  | Code | HTTP |
  |---|---|
  | `VALIDATION_ERROR` | 400 |
  | `UNAUTHENTICATED` | 401 (missing or unknown `x-user-id`) |
  | `FORBIDDEN` | 403 |
  | `NOT_FOUND` | 404 |
  | `CONFLICT` | 409 (unique violation, inactive vendor or item, etc.) |
  | `INVALID_TRANSITION` | 409 |
  | `INTERNAL_ERROR` | 500 (no stack trace leaks to the client) |

- **List envelope:** `{ "data": T[], "meta": { "page", "pageSize", "total", "totalPages" } }`.
  - Query params: `page` (default 1), `pageSize` (default 20, max 100), `search`, `sortBy` (a whitelist per resource), `sortOrder` (`asc|desc`), plus resource filters.
- **Money:** Postgres `NUMERIC(14,2)`; quantities are `NUMERIC(12,3)`.
  - The server does all arithmetic with `Prisma.Decimal`, and every total is computed on the server.
  - Money crosses the wire as a **string** (e.g. `"125000.00"`).
  - The web only formats these values, as INR in the `en-IN` locale.
- **Document numbers:** `PR-YYYY-NNNN` / `PO-YYYY-NNNN`, from a `DocumentSequence(prefix, year, lastValue)` table.
  - The row is incremented with `INSERT … ON CONFLICT DO UPDATE … RETURNING` inside the business transaction.
  - This is race-safe and leaves no gaps on rollback.
- **Mock auth:** the header's user switcher stores the selected user id in localStorage, and every request sends it as `x-user-id`. The server loads the user and role and enforces all authorisation itself. See ADR-001.
- **Config:** every setting comes from env vars, validated with Zod at boot. The process fails fast if config is invalid.
- **Logging:** pino + pino-http. Each request gets an id; authorisation headers and PII are never logged.
- **Production:** one Docker image. Express serves `/api/*` and the built SPA, with an `index.html` fallback for client routes.
  - At container start: `prisma migrate deploy` → seed if the DB is empty → start the server.

---

## 2. Folder structure

```
procurement-system/
├─ apps/
│  ├─ api/
│  │  ├─ prisma/            schema.prisma, migrations/, seed.ts
│  │  ├─ src/
│  │  │  ├─ app.ts          express app factory (testable, no listen)
│  │  │  ├─ server.ts       listen + graceful shutdown
│  │  │  ├─ config/env.ts   Zod-validated env
│  │  │  ├─ lib/            prisma.ts, logger.ts, errors.ts, pagination.ts, sequence.ts, money.ts
│  │  │  ├─ middleware/     current-user.ts, require-role.ts, validate.ts, error-handler.ts, not-found.ts
│  │  │  └─ modules/
│  │  │     ├─ health/
│  │  │     ├─ users/ departments/
│  │  │     ├─ vendors/ items/                  *.routes.ts, *.controller.ts, *.service.ts
│  │  │     ├─ requisitions/                    + requisition-workflow.ts (the ONLY place PR status changes)
│  │  │     ├─ approvals/                       inbox
│  │  │     ├─ purchase-orders/                 + purchase-order-workflow.ts
│  │  │     └─ dashboard/
│  │  └─ test/              setup.ts (truncate), factories.ts, *.test.ts
│  └─ web/
│     └─ src/
│        ├─ main.tsx, App.tsx, router.tsx
│        ├─ lib/            api-client.ts, query-client.ts, format.ts, current-user.tsx
│        ├─ components/     ui/ (shadcn), layout/, data-table/, status-badge.tsx, money.tsx, page-states.tsx
│        └─ features/       dashboard/ vendors/ items/ requisitions/ approvals/ purchase-orders/
│                           (each: pages/, components/, api.ts hooks)
├─ packages/shared/src/     enums.ts, schemas/*.ts, workflow/*.ts, money.ts, index.ts
├─ e2e/                     Playwright happy-path smoke test
├─ docs/                    PLAN.md, DEFINITION_OF_DONE.md, PROGRESS.md, DECISIONS.md
├─ .github/workflows/ci.yml
├─ Dockerfile, .dockerignore, docker-compose.yml, render.yaml
└─ package.json (workspaces), tsconfig.base.json, eslint.config.js, .prettierrc, .editorconfig, commitlint.config.js
```

---

## 3. Data model (ER diagram)

```mermaid
erDiagram
  DEPARTMENT ||--o{ USER : has
  DEPARTMENT ||--o{ PURCHASE_REQUISITION : "raised for"
  USER ||--o{ PURCHASE_REQUISITION : requests
  USER ||--o{ APPROVAL_ACTION : performs
  USER ||--o{ PURCHASE_ORDER : creates
  VENDOR ||--o{ PURCHASE_REQUISITION : "preferred by"
  VENDOR ||--o{ PURCHASE_ORDER : supplies
  ITEM ||--o{ REQUISITION_LINE : "requested as"
  ITEM ||--o{ PURCHASE_ORDER_LINE : "ordered as"
  PURCHASE_REQUISITION ||--|{ REQUISITION_LINE : contains
  PURCHASE_REQUISITION ||--o{ APPROVAL_ACTION : "history of"
  PURCHASE_REQUISITION ||--o| PURCHASE_ORDER : "converted to"
  PURCHASE_ORDER ||--|{ PURCHASE_ORDER_LINE : contains

  DEPARTMENT { uuid id PK  string code UK  string name }
  USER { uuid id PK  string name  string email UK  enum role  uuid departmentId FK }
  VENDOR {
    uuid id PK  string code UK  string name  string contactPerson  string email  string phone
    string gstin  string address  enum paymentTerms  enum status  datetime deletedAt  datetime createdAt  datetime updatedAt
  }
  ITEM {
    uuid id PK  string code UK  string name  string description  string category  enum unitOfMeasure
    decimal estimatedUnitPrice  enum status  datetime deletedAt
  }
  PURCHASE_REQUISITION {
    uuid id PK  string number UK  uuid requesterId FK  uuid departmentId FK  date requiredBy  string justification
    uuid preferredVendorId FK  enum status  decimal totalAmount  datetime submittedAt  datetime approvedAt
  }
  REQUISITION_LINE { uuid id PK  uuid requisitionId FK  uuid itemId FK  decimal quantity  decimal estimatedUnitPrice  decimal lineTotal }
  APPROVAL_ACTION { uuid id PK  uuid requisitionId FK  uuid actorId FK  enum action  enum fromStatus  enum toStatus  string comment  datetime createdAt }
  PURCHASE_ORDER {
    uuid id PK  string number UK  uuid requisitionId FK,UK  uuid vendorId FK  uuid createdById FK  enum status
    date orderDate  date expectedDeliveryDate  decimal totalAmount  string notes
  }
  PURCHASE_ORDER_LINE { uuid id PK  uuid purchaseOrderId FK  uuid itemId FK  decimal quantity  decimal unitPrice  decimal lineTotal  decimal receivedQuantity }
  DOCUMENT_SEQUENCE { string prefix PK  int year PK  int lastValue }
```

### Enums
| Enum | Values |
|---|---|
| `Role` | REQUESTER, APPROVER_MANAGER, APPROVER_FINANCE, PURCHASE_OFFICER, ADMIN |
| `RecordStatus` | ACTIVE, INACTIVE |
| `PaymentTerms` | ADVANCE, NET_15, NET_30, NET_45, NET_60 |
| `UnitOfMeasure` | NOS, KG, LITRE, METRE, BOX, SET, PACK, REAM |
| `RequisitionStatus` | DRAFT, SUBMITTED, MANAGER_APPROVED, APPROVED, REJECTED, PO_CREATED, CANCELLED |
| `ApprovalActionType` | SUBMIT, RESUBMIT, MANAGER_APPROVE, FINANCE_APPROVE, REJECT, CANCEL, PO_CREATE |
| `PurchaseOrderStatus` | ISSUED, PARTIALLY_RECEIVED, RECEIVED, CANCELLED |

### Key constraints
- Vendor and item `code` are unique; they are stored uppercase.
- GSTIN must match `^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`.
- Soft-deleted rows (`deletedAt` not null) are excluded from lists and lookups.
- `PurchaseOrder.requisitionId` is unique, so each PR yields at most one PO.

---

## 4. Workflows

### Purchase requisition state machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT: create
  DRAFT --> DRAFT: edit
  DRAFT --> SUBMITTED: submit (owner)
  DRAFT --> CANCELLED: cancel (owner)
  SUBMITTED --> APPROVED: manager approve [total ≤ threshold]
  SUBMITTED --> MANAGER_APPROVED: manager approve [total > threshold]
  MANAGER_APPROVED --> APPROVED: finance approve
  SUBMITTED --> REJECTED: manager reject (comment required)
  MANAGER_APPROVED --> REJECTED: finance reject (comment required)
  REJECTED --> REJECTED: edit
  REJECTED --> SUBMITTED: resubmit (owner)
  APPROVED --> PO_CREATED: generate PO (purchase officer)
  CANCELLED --> [*]
  PO_CREATED --> [*]
```

**Rules**

- **Single source of truth.**
  - The transitions are defined once, as a pure table in `packages/shared/src/workflow/requisition.ts`: `(fromStatus, action) → toStatus | guard`.
  - The API applies them only through `requisition-workflow.ts`.
  - Any transition not in the table returns `409 INVALID_TRANSITION`.
- **Threshold.**
  - Set by `APPROVAL_FINANCE_THRESHOLD`, default `50000`.
  - `total > threshold` needs Finance approval after Manager approval.
  - Evaluated against the server-computed total when the manager approves.
- **Who can act at each step.**
  - A manager step needs `APPROVER_MANAGER`; a finance step needs `APPROVER_FINANCE`.
  - An approver cannot act on a PR they raised (`403 FORBIDDEN`).
- **Rejection** needs a non-empty comment (400).
- **Editing.** Only the owner can edit, and only in DRAFT or REJECTED.
  - A submitted PR is re-validated: it needs at least one line, and every vendor and item must be ACTIVE.
  - `requiredBy` must not be in the past.
- **History.** Every transition appends an `ApprovalAction` row (who, when, action, from, to, comment) in the same transaction as the status change.

### Purchase order state machine

```mermaid
stateDiagram-v2
  [*] --> ISSUED: generate from APPROVED PR (transaction)
  ISSUED --> PARTIALLY_RECEIVED: receive (some qty)
  ISSUED --> RECEIVED: receive (all qty)
  PARTIALLY_RECEIVED --> PARTIALLY_RECEIVED: receive (more, not all)
  PARTIALLY_RECEIVED --> RECEIVED: receive (remaining)
  ISSUED --> CANCELLED: cancel (nothing received)
```

PO generation runs in a single DB transaction:
1. Lock and verify that the PR is APPROVED.
2. Verify the vendor is ACTIVE.
3. Allocate the PO number.
4. Copy the PR lines, applying any edited unit prices.
5. Compute the totals.
6. Insert the PO.
7. Move the PR to PO_CREATED and append history.

Receiving more than the remaining quantity → 400.

---

## 5. API endpoints

All routes are under `/api`. Every route except `/api/health` requires the `x-user-id` header. "Any" means any seeded user.

| Method | Path | Roles | Request | Response |
|---|---|---|---|---|
| GET | `/health` | public | – | `200 {status:"ok", db:"up", version}` (`503` if DB down) |
| GET | `/users` | public* | – | `200 User[]` (id, name, role, department) — feeds the switcher |
| GET | `/departments` | any | – | `200 Department[]` |
| GET | `/vendors` | any | `?page&pageSize&search&sortBy&sortOrder&status` | `200 Paginated<Vendor>` |
| GET | `/vendors/:id` | any | – | `200 Vendor` / `404` |
| POST | `/vendors` | ADMIN, PURCHASE_OFFICER | `VendorCreate` | `201 Vendor` / `400` / `409` duplicate code |
| PATCH | `/vendors/:id` | ADMIN, PURCHASE_OFFICER | `VendorUpdate` (partial, incl. status) | `200 Vendor` |
| DELETE | `/vendors/:id` | ADMIN | – | `204` (soft delete) |
| GET | `/items` | any | `?page&pageSize&search&sortBy&sortOrder&status&category` | `200 Paginated<Item>` |
| GET | `/items/:id` | any | – | `200 Item` |
| POST | `/items` | ADMIN, PURCHASE_OFFICER | `ItemCreate` | `201 Item` / `409` |
| PATCH | `/items/:id` | ADMIN, PURCHASE_OFFICER | `ItemUpdate` | `200 Item` |
| DELETE | `/items/:id` | ADMIN | – | `204` (soft delete) |
| GET | `/requisitions` | any | `?page&pageSize&search&sortBy&sortOrder&status&departmentId&mine&from&to` | `200 Paginated<RequisitionSummary>` |
| GET | `/requisitions/:id` | any | – | `200 RequisitionDetail` (lines, history, allowedActions for current user) |
| POST | `/requisitions` | REQUESTER, ADMIN | `RequisitionInput {departmentId?, requiredBy, justification, preferredVendorId?, lines:[{itemId, quantity, estimatedUnitPrice}]}` | `201 RequisitionDetail` (DRAFT) |
| PATCH | `/requisitions/:id` | owner (DRAFT/REJECTED) | `RequisitionInput` (lines replaced) | `200` / `409` |
| POST | `/requisitions/:id/submit` | owner | – | `200` → SUBMITTED / `409` |
| POST | `/requisitions/:id/cancel` | owner | `{comment?}` | `200` → CANCELLED / `409` |
| POST | `/requisitions/:id/approve` | APPROVER_MANAGER or APPROVER_FINANCE (per step) | `{comment?}` | `200` → MANAGER_APPROVED/APPROVED / `403` / `409` |
| POST | `/requisitions/:id/reject` | APPROVER_MANAGER or APPROVER_FINANCE (per step) | `{comment}` (required) | `200` → REJECTED / `400` / `403` / `409` |
| GET | `/approvals/inbox` | APPROVER_MANAGER, APPROVER_FINANCE | `?page&pageSize&search&sortBy&sortOrder` | `200 Paginated<RequisitionSummary & {ageDays}>` (excludes own PRs) |
| GET | `/purchase-orders` | any | `?page&pageSize&search&sortBy&sortOrder&status&vendorId&from&to` | `200 Paginated<PurchaseOrderSummary>` |
| GET | `/purchase-orders/:id` | any | – | `200 PurchaseOrderDetail` (vendor, lines, PR ref) |
| POST | `/purchase-orders` | PURCHASE_OFFICER, ADMIN | `{requisitionId, vendorId, expectedDeliveryDate?, notes?, lines:[{requisitionLineId, unitPrice}]}` | `201 PurchaseOrderDetail` / `409` (PR not APPROVED, vendor inactive) |
| POST | `/purchase-orders/:id/receive` | PURCHASE_OFFICER, ADMIN | `{lines:[{lineId, quantity}]}` | `200` (status derived) / `400` over-receipt / `409` |
| POST | `/purchase-orders/:id/cancel` | PURCHASE_OFFICER, ADMIN | `{reason}` | `200` → CANCELLED / `409` |
| GET | `/dashboard/summary` | any | `?from&to&departmentId` | `200 DashboardSummary` (see below) |

\* `/users` is public because the switcher needs it before a user has been chosen.

**DashboardSummary**
```
{
  prCountsByStatus: Record<RequisitionStatus, number>,
  poCountsByStatus: Record<PurchaseOrderStatus, number>,
  awaitingApproval: [{id, number, requester, department, total, status, submittedAt, ageDays}],
  approvedWithoutPo: [{id, number, department, total, approvedAt, ageDays}],
  openPurchaseOrders: [{id, number, vendor, total, status, orderDate, receivedPercent}],
  pendingValue: { awaitingApproval: string, approvedNotOrdered: string, openOrders: string, total: string }
}
```

---

## 6. Frontend pages and routes

| Route | Page | Visible to |
|---|---|---|
| `/` | Dashboard: KPI cards, status charts, three pending tables, date range + department filters | all |
| `/vendors` | Vendor list (search, sort, status filter, pagination) | all (actions: ADMIN, PURCHASE_OFFICER) |
| `/vendors/new`, `/vendors/:id/edit` | Vendor form | ADMIN, PURCHASE_OFFICER |
| `/items` | Item list | all (actions: ADMIN, PURCHASE_OFFICER) |
| `/items/new`, `/items/:id/edit` | Item form | ADMIN, PURCHASE_OFFICER |
| `/requisitions` | PR list with "Mine" toggle and status/department filters | all |
| `/requisitions/new`, `/requisitions/:id/edit` | PR form with dynamic line items and a live (display-only) total | REQUESTER, ADMIN (owner) |
| `/requisitions/:id` | PR detail: lines, approval timeline, action buttons from `allowedActions` | all |
| `/approvals` | Approval inbox with age in days; approve/reject dialog | APPROVER_MANAGER, APPROVER_FINANCE |
| `/purchase-orders` | PO list | all |
| `/purchase-orders/new?requisitionId=` | Generate PO: pick an ACTIVE vendor, edit unit prices | PURCHASE_OFFICER, ADMIN |
| `/purchase-orders/:id` | PO detail with a receive-goods dialog | all (actions: PURCHASE_OFFICER, ADMIN) |
| `/purchase-orders/:id/print` | Printable PO (print CSS, no app chrome) | all |
| `*` | Not found | all |

The header contains the app title, the navigation and a **user switcher** (name · role · department).
- Navigation and actions are hidden by role. This is for convenience only: the server enforces every rule.
- Every data view has loading (skeleton), empty and error (with retry) states.

---

## 7. Phase breakdown

### Phase 0 — Planning
- [ ] docs/PLAN.md, DEFINITION_OF_DONE.md, PROGRESS.md, DECISIONS.md, CLAUDE.md
- [ ] Open questions answered by the owner

### Phase 1 — Repo scaffold and tooling
- [ ] Root `package.json` with workspaces, `engines.node >=24`, `.nvmrc`, shared scripts (`dev`, `lint`, `typecheck`, `test`, `build`, `format`)
- [ ] `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) + per-workspace tsconfigs
- [ ] ESLint flat config (typescript-eslint type-checked, react-hooks, no `any`) and Prettier
- [ ] `.editorconfig`, `.gitignore`, `.env.example`, `.vscode/settings.json` and `extensions.json`
- [ ] Husky + lint-staged pre-commit; commitlint commit-msg hook
- [ ] Empty `apps/api`, `apps/web` and `packages/shared`, each with one passing test
- [ ] GitHub Actions CI: install → lint → typecheck → test (Postgres service) → build

### Phase 2 — Docker and database
- [ ] `docker-compose.yml`: postgres:16 (dev + test DBs, healthcheck), api (tsx watch), web (vite) with hot reload
- [ ] Prisma schema (all entities, enums, indexes) + first migration
- [ ] Idempotent seed: departments, users per role, about 15 Indian vendors (valid GSTINs), about 30 items, PRs in every status, POs in every status
- [ ] Test DB setup: migrate the test DB, truncate between tests, factories

### Phase 3 — Deployment skeleton (gate: live `/api/health` before features)
- [ ] Multi-stage production `Dockerfile` (deps → build → slim runtime, non-root) + `.dockerignore`
- [ ] Express serves the SPA build; `/api/health` checks the DB
- [ ] `render.yaml` (Docker, free plan, healthCheckPath, env vars)
- [ ] Click-by-click Neon + Render instructions; owner deploys; live health confirmed

### Phase 4 — API: vendors and items
- [ ] Shared schemas (GSTIN, phone, email, code format)
- [ ] Pagination/search/sort helper with sort whitelist
- [ ] CRUD services and routes, soft delete, unique code → 409, role guards
- [ ] Supertest tests: CRUD, validation, duplicates, roles, pagination, search, soft delete

### Phase 5 — API: requisitions and approval workflow
- [ ] Shared workflow table + unit tests for every legal and illegal transition
- [ ] PR create/edit with server-computed totals; inactive vendor/item rejected; required-by not in the past
- [ ] Submit, resubmit, cancel, approve (manager/finance, threshold), reject (comment), no self-approval
- [ ] Approval history; inbox with age in days
- [ ] Tests for every transition and rule, including the threshold boundary (exactly 50,000 vs 50,000.01)

### Phase 6 — API: purchase orders and dashboard
- [ ] PO generation transaction + numbering; receive; cancel; PO workflow module
- [ ] Dashboard summary queries with date and department filters
- [ ] Tests: transaction rollback, numbering sequence, inactive vendor, over-receipt, dashboard figures

### Phase 7 — Web: shell, role switcher, vendors and items
- [ ] Tailwind + shadcn/ui setup, layout, navigation, user switcher, API client injecting `x-user-id`, error mapping
- [ ] Reusable server-paginated data table (search, sort, pagination in URL params)
- [ ] Vendor and item list and form pages; RTL tests for the form and switcher

### Phase 8 — Web: requisitions and approvals
- [ ] PR form with dynamic line items (`useFieldArray`) and item picker
- [ ] PR list, detail, approval timeline, action buttons from `allowedActions`
- [ ] Approval inbox with approve/reject dialogs; RTL tests for the line-item form and the reject dialog

### Phase 9 — Web: purchase orders and dashboard
- [ ] Generate-PO page, PO list, detail, receive dialog, printable view
- [ ] Dashboard KPIs, charts, pending tables, filters

### Phase 10 — Hardening
- [ ] Playwright smoke: create vendor and item → raise PR → manager + finance approve → generate PO → see it on the dashboard
- [ ] Accessibility pass (labels, focus, contrast, keyboard), empty/error states audit
- [ ] Seed polish; final deploy; verify the happy path on the live URL

### Phase 11 — Documentation
- [ ] README: live link + cold-start note, screenshots, features, stack, architecture, ER + state diagrams, setup with and without Docker, env vars, scripts, testing, deployment, demo users, assumptions, out of scope, future work
