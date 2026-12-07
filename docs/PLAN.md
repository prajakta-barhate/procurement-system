# Project Plan — Procurement Management System

A working prototype of a procurement system. It covers the vendor master, purchase requisitions (PR), item and quantity management, a multi-level approval workflow, purchase order (PO) generation and a pending-purchase dashboard.

Stack: React + Node.js + PostgreSQL, organised as a TypeScript monorepo.

Visual diagrams (architecture, request path, feature flow, status flows, table map, columns): open [architecture.html](architecture.html) in a browser.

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

| Workspace         | Purpose                                                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`        | Vite + React + TS SPA. Uses Tailwind and shadcn/ui. TanStack Query handles server state and React Hook Form + Zod handles forms.        |
| `apps/api`        | Express + TS REST API. Uses Prisma, pino logging and Zod validation.                                                                    |
| `packages/shared` | Zod schemas (the single source of truth for request validation), enums, DTO types, money helpers and the PR/PO state-transition tables. |

### API request pipeline

```
route → currentUser (x-user-id) → requireRole(...) → validate(zodSchema) → controller (thin) → service (rules, transactions) → Prisma
                                                                                             ↘ errors → errorHandler → {error:{code,message,details}}
```

### Cross-cutting conventions

- **Error envelope:** `{ "error": { "code": string, "message": string, "details"?: unknown } }`.

  | Code                 | HTTP                                                  |
  | -------------------- | ----------------------------------------------------- |
  | `VALIDATION_ERROR`   | 400                                                   |
  | `UNAUTHENTICATED`    | 401 (missing or unknown `x-user-id`)                  |
  | `FORBIDDEN`          | 403                                                   |
  | `NOT_FOUND`          | 404                                                   |
  | `CONFLICT`           | 409 (unique violation, inactive vendor or item, etc.) |
  | `INVALID_TRANSITION` | 409                                                   |
  | `INTERNAL_ERROR`     | 500 (no stack trace leaks to the client)              |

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
  - At container start: `prisma migrate deploy` → idempotent seed (adds only missing sample rows) → start the server.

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
    uuid id PK  string code UK  string name  string description  enum category  enum unitOfMeasure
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

| Enum                  | Values                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `Role`                | REQUESTER, APPROVER_MANAGER, APPROVER_FINANCE, PURCHASE_OFFICER, ADMIN                          |
| `RecordStatus`        | ACTIVE, INACTIVE                                                                                |
| `PaymentTerms`        | ADVANCE, NET_15, NET_30, NET_45, NET_60                                                         |
| `UnitOfMeasure`       | NOS, KG, LITRE, METRE, BOX, SET, PACK, REAM                                                     |
| `ItemCategory`        | RAW_MATERIALS, FRAGRANCES, PACKAGING, LAB_SUPPLIES, PRODUCTION_CONSUMABLES, MARKETING_MATERIALS |
| `RequisitionStatus`   | DRAFT, SUBMITTED, MANAGER_APPROVED, APPROVED, REJECTED, PO_CREATED, CANCELLED                   |
| `ApprovalActionType`  | SUBMIT, RESUBMIT, MANAGER_APPROVE, FINANCE_APPROVE, REJECT, CANCEL, PO_CREATE                   |
| `PurchaseOrderStatus` | ISSUED, PARTIALLY_RECEIVED, RECEIVED, CANCELLED                                                 |

### Key constraints

- Vendor and item `code` are unique; they are stored uppercase.
- GSTIN must match `^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`.
- Soft-deleted rows (`deletedAt` not null) are excluded from lists and lookups.
- `PurchaseOrder.requisitionId` is unique, so each PR yields at most one PO.

### Seed data

Demo data, a few hundred rows in total. Every row links to real rows in the tables it references, so every screen and the dashboard agree.

| Table               | Rows     | Details                                                                                                                                                                                                                                        | Added in      |
| ------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Department          | 5        | IT, Admin, Operations, Finance, HR                                                                                                                                                                                                             | Step 1        |
| User                | 7        | 2 REQUESTER (different departments), 2 APPROVER_MANAGER, 1 APPROVER_FINANCE, 1 PURCHASE_OFFICER, 1 ADMIN                                                                                                                                       | Step 1        |
| Vendor              | 15       | Indian vendors with valid GSTINs, mixed payment terms; 13 ACTIVE, 2 INACTIVE                                                                                                                                                                   | Step 3        |
| Item                | 30       | About 6 categories, mixed units of measure; 28 ACTIVE, 2 INACTIVE                                                                                                                                                                              | Step 4        |
| PurchaseRequisition | 25       | DRAFT 3, SUBMITTED 4, CANCELLED 2 (Step 5); MANAGER_APPROVED 3, APPROVED 3, REJECTED 2 (Step 6); PO_CREATED 7 and APPROVED 1 more whose order was cancelled (Step 7). Totals both above and below ₹50,000, including one of exactly ₹50,000.00 | Steps 5–7     |
| RequisitionLine     | about 80 | 2–5 lines per PR, active items only                                                                                                                                                                                                            | Steps 5–7     |
| ApprovalAction      | about 55 | Each PR's history matches its status (e.g. APPROVED over ₹50,000 = submit → manager approve → finance approve). Step 6 also back-fills history for the Step 5 PRs                                                                              | Steps 6–7     |
| PurchaseOrder       | 8        | One per PO_CREATED PR, active vendors only: ISSUED 3, PARTIALLY_RECEIVED 2, RECEIVED 2, CANCELLED 1; open orders due ahead of today except one overdue                                                                                         | Step 7        |
| PurchaseOrderLine   | about 25 | Copied from the PR's lines; received quantities match the PO status                                                                                                                                                                            | Step 7        |
| DocumentSequence    | 2        | PR and PO counters for the current year, set past the seeded numbers                                                                                                                                                                           | Steps 5 and 7 |

Rules:

- **Fixed, not random:** the same seed always gives the same rows and totals, so dashboard tests can check known figures.
- **Idempotent:** running the seed again changes nothing it made before; on a container start it adds only missing sample rows.
- **Dates relative to today:** PRs are spread over the last 90 days so ages and date filters show data; open PRs have a future `requiredBy`.
- **Demo-friendly:** at least one SUBMITTED PR raised by each requester, so a manager always has something in the inbox and self-approval can be shown being refused.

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
  - A manager step needs `APPROVER_MANAGER` or `ADMIN`; a finance step needs `APPROVER_FINANCE` or `ADMIN` (ADR-014).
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

| Method | Path                           | Roles                                                     | Request                                                                                                                                  | Response                                                                  |
| ------ | ------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| GET    | `/health`                      | public                                                    | –                                                                                                                                        | `200 {status:"ok", db:"up", version}` (`503` if DB down)                  |
| GET    | `/users`                       | public*                                                   | –                                                                                                                                        | `200 User[]` (id, name, role, department) — feeds the switcher            |
| GET    | `/departments`                 | any                                                       | –                                                                                                                                        | `200 Department[]`                                                        |
| GET    | `/vendors`                     | any                                                       | `?page&pageSize&search&sortBy&sortOrder&status&paymentTerms`                                                                             | `200 Paginated<Vendor>`                                                   |
| GET    | `/vendors/:id`                 | any                                                       | –                                                                                                                                        | `200 Vendor` / `404`                                                      |
| POST   | `/vendors`                     | ADMIN, PURCHASE_OFFICER                                   | `VendorCreate`                                                                                                                           | `201 Vendor` / `400` / `409` duplicate code                               |
| PATCH  | `/vendors/:id`                 | ADMIN, PURCHASE_OFFICER                                   | `VendorUpdate` (partial, incl. status)                                                                                                   | `200 Vendor`                                                              |
| DELETE | `/vendors/:id`                 | ADMIN                                                     | –                                                                                                                                        | `204` (soft delete)                                                       |
| GET    | `/items`                       | any                                                       | `?page&pageSize&search&sortBy&sortOrder&status&category`                                                                                 | `200 Paginated<Item>`                                                     |
| GET    | `/items/:id`                   | any                                                       | –                                                                                                                                        | `200 Item`                                                                |
| POST   | `/items`                       | ADMIN, PURCHASE_OFFICER                                   | `ItemCreate`                                                                                                                             | `201 Item` / `409`                                                        |
| PATCH  | `/items/:id`                   | ADMIN, PURCHASE_OFFICER                                   | `ItemUpdate`                                                                                                                             | `200 Item`                                                                |
| DELETE | `/items/:id`                   | ADMIN                                                     | –                                                                                                                                        | `204` (soft delete)                                                       |
| GET    | `/requisitions`                | any                                                       | `?page&pageSize&search&sortBy&sortOrder&status&departmentId&requesterId&from&to` (filters take several values: `status=DRAFT,SUBMITTED`) | `200 Paginated<RequisitionSummary>`                                       |
| GET    | `/requisitions/:id`            | any                                                       | –                                                                                                                                        | `200 RequisitionDetail` (lines, history, allowedActions for current user) |
| POST   | `/requisitions`                | REQUESTER, ADMIN                                          | `RequisitionInput {requiredBy, justification, preferredVendorId?, lines:[{itemId, quantity, estimatedUnitPrice}]}`                       | `201 RequisitionDetail` (DRAFT)                                           |
| PATCH  | `/requisitions/:id`            | owner (DRAFT/REJECTED)                                    | `RequisitionInput` (lines replaced)                                                                                                      | `200` / `409`                                                             |
| POST   | `/requisitions/:id/submit`     | owner                                                     | –                                                                                                                                        | `200` → SUBMITTED / `409`                                                 |
| POST   | `/requisitions/:id/cancel`     | owner                                                     | `{comment?}`                                                                                                                             | `200` → CANCELLED / `409`                                                 |
| POST   | `/requisitions/:id/approve`    | APPROVER_MANAGER or APPROVER_FINANCE (per step), or ADMIN | `{comment?}`                                                                                                                             | `200` → MANAGER_APPROVED/APPROVED / `403` / `409`                         |
| POST   | `/requisitions/:id/reject`     | APPROVER_MANAGER or APPROVER_FINANCE (per step), or ADMIN | `{comment}` (required)                                                                                                                   | `200` → REJECTED / `400` / `403` / `409`                                  |
| GET    | `/approvals/rules`             | any                                                       | —                                                                                                                                        | `200 {financeThreshold}`                                                  |
| GET    | `/approvals/inbox`             | APPROVER_MANAGER, APPROVER_FINANCE, ADMIN                 | `?page&pageSize&search&sortBy&sortOrder&status&departmentId`                                                                             | `200 Paginated<RequisitionSummary & {ageDays}>` (excludes own PRs)        |
| GET    | `/purchase-orders`             | any                                                       | `?page&pageSize&search&sortBy&sortOrder&status&vendorId&from&to`                                                                         | `200 Paginated<PurchaseOrderSummary>`                                     |
| GET    | `/purchase-orders/:id`         | any                                                       | –                                                                                                                                        | `200 PurchaseOrderDetail` (vendor, lines, PR ref)                         |
| POST   | `/purchase-orders`             | PURCHASE_OFFICER, ADMIN                                   | `{requisitionId, vendorId, expectedDeliveryDate?, notes?, lines:[{requisitionLineId, unitPrice}]}`                                       | `201 PurchaseOrderDetail` / `409` (PR not APPROVED, vendor inactive)      |
| POST   | `/purchase-orders/:id/receive` | PURCHASE_OFFICER, ADMIN                                   | `{lines:[{lineId, quantity}]}`                                                                                                           | `200` (status derived) / `400` over-receipt / `409`                       |
| POST   | `/purchase-orders/:id/cancel`  | PURCHASE_OFFICER, ADMIN                                   | `{reason}`                                                                                                                               | `200` → CANCELLED / `409`                                                 |
| GET    | `/dashboard/summary`           | any                                                       | `?from&to&departmentId`                                                                                                                  | `200 DashboardSummary` (see below)                                        |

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

| Route                                         | Page                                                                                       | Visible to                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `/`                                           | Dashboard: KPI cards, status charts, three pending tables, date range + department filters | all                                       |
| `/vendors`                                    | Vendor list (search, sort, status filter, pagination)                                      | all (actions: ADMIN, PURCHASE_OFFICER)    |
| `/vendors/:id`                                | Vendor details, read-only (contact, GSTIN, terms, address)                                 | all (actions: ADMIN, PURCHASE_OFFICER)    |
| `/vendors/new`, `/vendors/:id/edit`           | Vendor form                                                                                | ADMIN, PURCHASE_OFFICER                   |
| `/items`                                      | Item list                                                                                  | all (actions: ADMIN, PURCHASE_OFFICER)    |
| `/items/:id`                                  | Item details, read-only (category, unit, quantity rule, price)                             | all (actions: ADMIN, PURCHASE_OFFICER)    |
| `/items/new`, `/items/:id/edit`               | Item form                                                                                  | ADMIN, PURCHASE_OFFICER                   |
| `/requisitions`                               | PR list with "Mine" toggle and status/department filters                                   | all                                       |
| `/requisitions/new`, `/requisitions/:id/edit` | PR form with dynamic line items and a live (display-only) total                            | REQUESTER, ADMIN (owner)                  |
| `/requisitions/:id`                           | PR detail: lines, approval timeline, action buttons from `allowedActions`                  | all                                       |
| `/approvals`                                  | Approval inbox with age in days; approve/reject dialog                                     | APPROVER_MANAGER, APPROVER_FINANCE, ADMIN |
| `/purchase-orders`                            | PO list                                                                                    | all                                       |
| `/purchase-orders/new?requisitionId=`         | Generate PO: pick an ACTIVE vendor, edit unit prices                                       | PURCHASE_OFFICER, ADMIN                   |
| `/purchase-orders/:id`                        | PO detail with a receive-goods dialog                                                      | all (actions: PURCHASE_OFFICER, ADMIN)    |
| `/purchase-orders/:id/print`                  | Printable PO (print CSS, no app chrome)                                                    | all                                       |
| `*`                                           | Not found                                                                                  | all                                       |

The header contains the app title, the navigation and a **user switcher** (name · role · department).

- Navigation and actions are hidden by role. This is for convenience only: the server enforces every rule.
- Every data view has loading (skeleton), empty and error (with retry) states.

---

## 7. Delivery plan: one feature at a time

The six required features are built **separately, one step at a time**.

- Each feature step is a complete vertical slice: shared schemas → Prisma model and migration → seed data → API and tests → UI pages and tests.
- A step starts only after the previous step meets the Definition of Done and the owner has seen it working.
- Everything is built and tested locally first. Going live (Step 2b) happens after Step 9 (ADR-018).
- Each step adds only its own tables. The full data model (section 3) is the long-term target, not something built up front.

### Requirement → step map

| Assignment requirement       | Step | Code name              | Main tables                              | API                                                        | Screens            |
| ---------------------------- | ---- | ---------------------- | ---------------------------------------- | ---------------------------------------------------------- | ------------------ |
| Vendor master                | 3    | `vendors`              | `Vendor`                                 | `/vendors`                                                 | `/vendors`         |
| Item and quantity management | 4    | `items`                | `Item` (+ quantities on PR and PO lines) | `/items`                                                   | `/items`           |
| Purchase requisition         | 5    | `requisitions` (PR)    | `PurchaseRequisition`, `RequisitionLine` | `/requisitions`                                            | `/requisitions`    |
| Approval workflow            | 6    | `approvals`            | `ApprovalAction`                         | `/requisitions/:id/approve`, `/reject`, `/approvals/inbox` | `/approvals`       |
| Purchase order generation    | 7    | `purchase-orders` (PO) | `PurchaseOrder`, `PurchaseOrderLine`     | `/purchase-orders`                                         | `/purchase-orders` |
| Pending purchase dashboard   | 8    | `dashboard`            | (reads the tables above)                 | `/dashboard/summary`                                       | `/`                |

**Why this order:** each feature needs the one before it. A PR needs items to order (and optionally a vendor), approval needs a PR, a PO needs an approved PR, and the dashboard summarises them all. Items come before PRs for that reason, even though the assignment lists PRs first.

### Step 0 — Planning

- [ ] docs/PLAN.md, DEFINITION_OF_DONE.md, PROGRESS.md, DECISIONS.md, CLAUDE.md
- [x] Open questions answered by the owner (ADR-014, ADR-015)

### Step 1 — Foundation (no business features)

- [x] Root `package.json` with workspaces, `engines.node >=24`, `.nvmrc`, shared scripts (`dev`, `lint`, `typecheck`, `test`, `build`, `format`)
- [x] `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) + per-workspace tsconfigs
- [x] ESLint flat config (typescript-eslint type-checked, react-hooks, no `any`) and Prettier
- [x] `.editorconfig`, `.gitignore`, `.env.example`, `.vscode/settings.json` and `extensions.json`
- [x] Husky + lint-staged pre-commit; commitlint commit-msg hook
- [x] `docker-compose.yml`: postgres:16 (dev + test DBs, healthcheck) and one `app` service running the API (tsx watch) and web (vite) with hot reload
- [x] API skeleton: env config, pino logger, error handler and `AppError`, `/api/health` checking the DB
- [x] Prisma base schema: `Department`, `User` (with `Role`) + first migration; seed 5 departments and 7 users (see section 3, Seed data)
- [x] Mock auth: `currentUser` middleware reading `x-user-id`; `GET /api/users` (switcher) and `GET /api/users/me`
- [x] Test setup: test DB migrate, truncate between tests, factories
- [x] Web shell: Tailwind, layout, navigation, user switcher, API client injecting `x-user-id`, error mapping, loading and error states
- [x] GitHub Actions CI: install → format check → lint → typecheck → test (Postgres service) → build
- Moved to the step that first uses them (ADR-017): `validate()` middleware, `requireRole()` guard, pagination helper and data table → Step 3; `DocumentSequence` → Step 5.
- **Demo:** `docker compose up` → the app opens, the user switcher lists seeded users, `/api/health` is OK.

### Step 2a — Production image, tested locally

- [x] Multi-stage production `Dockerfile` (build → production dependencies → slim runtime, non-root) + `.dockerignore`
- [x] Express serves the SPA build with an `index.html` fallback
- [x] Entrypoint: `prisma migrate deploy` → idempotent seed → start the server
- [x] `docker-compose.prod.yml` runs the image with its own Postgres on http://localhost:8080
- [x] CI builds the image
- **Demo:** `docker compose -f docker-compose.prod.yml up --build` → http://localhost:8080 shows the app shell and `/api/health` is OK.

### Step 3 — Feature 1: Vendor master

- [x] Shared schemas (GSTIN, phone, email, code format); `RecordStatus` and `PaymentTerms` enums
- [x] Infrastructure first used here: `validate()` middleware, `requireRole()` guard, shared pagination/search/sort helper with sort whitelist, reusable server-paginated data table, Prisma error mapping (unique → 409)
- [x] `Vendor` model + migration; seed 15 Indian vendors with valid GSTINs (2 inactive)
- [x] API: list (search, sort, status filter, pagination), get, create, update, soft delete; unique code → 409; role guards
- [x] Supertest tests: CRUD, validation, duplicates, roles, pagination, search, soft delete
- [x] Web: vendor list and form pages; RTL test for the form
- **Demo:** as PURCHASE_OFFICER, add, edit, search and deactivate a vendor; as REQUESTER, see the list but no edit buttons.

### Step 4 — Feature 2: Item and quantity management

- [x] Shared schemas (code, unit of measure, category, money, quantity precision per unit for `NUMERIC(12,3)`); items reuse `RecordStatus`
- [x] `Item` model + migration; seed 30 items across 6 categories (2 inactive)
- [x] API: list (search, sort, status and category filters, pagination), get, create, update, soft delete; role guards
- [x] Supertest tests: CRUD, validation, duplicates, roles, filters, soft delete
- [x] Web: item list, details, add and edit pages; RTL tests for the form and every page
- **Demo:** add, edit, filter and deactivate an item. Quantities are entered against items in Step 5 (PR lines) and received in Step 7 (PO lines).

### Step 5 — Feature 3: Purchase requisition

- [x] Shared PR schemas, `RequisitionStatus` enum, the workflow transition table (`DRAFT`, `SUBMITTED`, `CANCELLED` only for now) + unit tests
- [x] `PurchaseRequisition`, `RequisitionLine`, `DocumentSequence` models + migration; PR-YYYY-NNNN numbering
- [x] API: create and edit (lines replaced, server-computed totals), list (Mine, status, department, dates), detail, submit, cancel; inactive vendor or item rejected; required-by not in the past
- [x] Supertest tests: totals, validation, ownership, illegal transitions → 409, numbering
- [x] Web: PR form with dynamic line items (`useFieldArray`), item picker and live display-only total; PR list and detail; RTL test for the line-item form
- [x] Seed 9 PRs: DRAFT 3, SUBMITTED 4, CANCELLED 2, with their lines
- Department comes from the requester (no `departmentId` input); route-level code splitting added (ADR-023).
- **Demo:** as REQUESTER, raise a PR with three items, save it as draft, edit quantities, submit it.

### Step 6 — Feature 4: Approval workflow

- [x] Extend the transition table: manager approve (threshold), finance approve, reject (comment required), resubmit; unit tests for every legal and illegal transition
- [x] `ApprovalAction` model + migration; every transition writes history in the same transaction
- [x] API: approve, reject, approval inbox with age in days; no self-approval; `allowedActions` on PR detail
- [x] Tests for every rule, including the threshold boundary (exactly 50,000 vs 50,000.01)
- [x] Web: approval inbox, approve/reject dialogs, approval timeline and action buttons on PR detail; RTL test for the reject dialog
- [x] Seed 8 more PRs: MANAGER_APPROVED 3, APPROVED 3, REJECTED 2; back-fill approval history for all PRs
- Managers approve their own department's requisitions; finance and admins all departments (ADR-025).
- **Demo:** a ₹60,000 PR goes requester → manager → finance → APPROVED; a ₹20,000 PR needs the manager only; a rejected PR is edited and resubmitted.

### Step 7 — Feature 5: Purchase order generation

- [x] Shared PO schemas, `PurchaseOrderStatus` enum, PO transition table + unit tests
- [x] `PurchaseOrder`, `PurchaseOrderLine` models + migration; PO-YYYY-NNNN numbering
- [x] API: generate a PO from an APPROVED PR in one transaction (PR → PO_CREATED), list, detail, receive quantities, cancel
- [x] Tests: transaction rollback, numbering sequence, inactive vendor, PR not approved, over-receipt
- [x] Web: generate-PO page, PO list, detail, receive dialog, printable view
- [x] Seed 8 PO_CREATED PRs with their POs: ISSUED 3, PARTIALLY_RECEIVED 2, RECEIVED 2, CANCELLED 1
- **Demo:** as PURCHASE_OFFICER, turn an approved PR into a PO, receive part of it, print it.

### Step 8 — Feature 6: Pending purchase dashboard

- [x] Shared `DashboardSummary` schema
- [x] API: `/dashboard/summary` with date and department filters (counts by status, awaiting approval, approved without PO, open POs, pending values)
- [x] Tests: dashboard figures against known seed data
- [x] Web: KPI cards, status charts, three pending tables, filters
- **Demo:** the dashboard numbers change as a PR moves through approval and into a PO.

### Step 9 — Hardening

- [x] Playwright smoke: create vendor and item → raise PR → manager + finance approve → generate PO → see it on the dashboard
- [x] Accessibility pass (labels, focus, contrast, keyboard), empty/error states audit
- [x] Seed polish

### Step 2b — Deploy to Render + Neon (after Step 9, owner decision 2026-12-05)

- [ ] `render.yaml` (Docker, free plan, healthCheckPath, env vars)
- [ ] Click-by-click Neon + Render instructions; owner deploys; live health confirmed
- [ ] Verify the happy path on the live URL
- **Demo:** the live URL shows the full app and `/api/health` is OK.

### Step 10 — Documentation

- [ ] README: live link + cold-start note, screenshots, features, stack, architecture, ER + state diagrams, setup with and without Docker, env vars, scripts, testing, deployment, demo users, assumptions, out of scope, future work
