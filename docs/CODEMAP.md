# Code map and reuse catalog

What lives where, and what to reuse. **Read this before building anything new**, and update it in the same commit when you add, move or change a reusable piece.

Rule of thumb: if a second feature would need it, it belongs in a shared folder (`packages/shared`, `apps/api/src/lib|middleware`, `apps/web/src/components|hooks|lib`), not inside a feature folder.

## 1. Project structure

```
packages/shared/src/        Used by API and web: schemas, enums, labels, role rules, validators
apps/api/src/
  config/env.ts             Env vars, validated with Zod at boot
  lib/                      Framework-free helpers (errors, pagination, Prisma helpers, logging)
  middleware/               Express middleware (current user, roles, validation, errors)
  modules/<feature>/        routes → controller → service, one folder per feature
  db/                       Seed script and seed data
apps/api/prisma/            Schema and migrations
apps/api/test/              Supertest API tests against a real Postgres, plus factories
apps/web/src/
  components/               Shared UI used by every feature (see section 3)
  components/ui/            Low-level controls (button, inputs, dialog, badge)
  components/data-table/    Server-paginated table, pagination, search box
  components/layout/        App shell and the demo user switcher
  hooks/                    Shared React hooks
  lib/                      API client, current user, formatting, role text
  features/<feature>/       api.ts (TanStack Query hooks), components/, pages/
  test/                     Test helpers (renderPage, fetch mock, setup)
docs/                       PLAN, PROGRESS, DECISIONS, DEFINITION_OF_DONE, this file
```

## 2. Shared package (`packages/shared/src`)

| Piece                                                                                                                                  | File                                 | Use it for                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ROLES`, `ROLE_LABELS`                                                                                                                 | `enums.ts`                           | Role values and their display names                                                                                                                                    |
| `RECORD_STATUSES`, `RECORD_STATUS_LABELS`                                                                                              | `enums.ts`                           | Active/Inactive on master data (vendors, items)                                                                                                                        |
| `PAYMENT_TERMS`, `PAYMENT_TERMS_LABELS`                                                                                                | `enums.ts`                           | Vendor payment terms                                                                                                                                                   |
| `UNITS_OF_MEASURE`, `UNIT_OF_MEASURE_LABELS`, `ITEM_CATEGORIES`, `ITEM_CATEGORY_LABELS`                                                | `enums.ts`                           | Item units and categories                                                                                                                                              |
| `REQUISITION_STATUSES`, `REQUISITION_STATUS_LABELS`                                                                                    | `enums.ts`                           | Requisition statuses (all seven, including the approval and PO ones)                                                                                                   |
| `BUSINESS_TIME_ZONE`, `todayIsoDate`, `startOfBusinessDay`, `isoDateSchema`                                                            | `dates.ts`                           | Business dates are calendar days in India: "today", the start of a day for date filters, YYYY-MM-DD inputs                                                             |
| `errorResponseSchema`                                                                                                                  | `errors.ts`                          | The `{error:{code,message,details}}` envelope                                                                                                                          |
| `isValidGstin`, `gstinCheckCharacter`                                                                                                  | `gstin.ts`                           | GSTIN validation, including the check character                                                                                                                        |
| `estimateLineTotal`, `addMoney`                                                                                                        | `money.ts`                           | Exact on-screen estimates while typing (integer maths, no floats). The API computes the stored totals                                                                  |
| `moneySchema`                                                                                                                          | `money.ts`                           | Every money input: positive rupees, up to 2 decimals, **as a string** (never a float)                                                                                  |
| `quantitySchema`, `quantityFitsUnit`, `allowsFractionalQuantity`, `describeQuantityRule`, `QUANTITY_MAX_DECIMALS`                      | `quantity.ts`                        | Quantity precision per unit: counted units whole, measured units (kg, litre, metre) up to 3 decimals. Requisition and PO lines use these                               |
| `hasRole`, `MASTER_DATA_MANAGER_ROLES`, `MASTER_DATA_DELETE_ROLES`, `REQUISITION_CREATOR_ROLES`                                        | `permissions.ts`                     | Role rules (master data = vendors, items). Add new role lists here, never inline in an app                                                                             |
| `recordCodeSchema`, `emptyToUndefined`                                                                                                 | `schemas/common.ts`                  | Codes (uppercase, unique) for any record; empty form/query values as "not given"                                                                                       |
| `listQuerySchema(sortFields, { defaultSortOrder })`, `paginatedSchema`, `idParamsSchema`                                               | `schemas/list.ts`                    | Every list endpoint's query (page, pageSize, search, sortBy, sortOrder) and response                                                                                   |
| `vendorInputSchema`, `vendorUpdateSchema`, `vendorSchema`, `vendorListQuerySchema`                                                     | `schemas/vendor.ts`                  | Vendor input and output                                                                                                                                                |
| `itemInputSchema`, `itemUpdateSchema`, `itemSchema`, `itemListQuerySchema`                                                             | `schemas/item.ts`                    | Item input and output. Copy this split (create, update, output, list query) for new entities                                                                           |
| `requisitionInputSchema`, `requisitionFormSchema`, `requisitionSummarySchema`, `requisitionDetailSchema`, `requisitionListQuerySchema` | `schemas/requisition.ts`             | Requisition input (lines replace the old ones), the web form (adds each line's unit), list rows and the details page (with `allowedActions`). Copy for purchase orders |
| `nextRequisitionStatus`, `allowedRequisitionActions`, `isRequisitionEditable`                                                          | `workflow/requisition.ts`            | **The requisition state machine.** The API moves a status only through it; the web shows the actions it allows. Purchase orders get `workflow/purchase-order.ts`       |
| `USER_ID_HEADER`, `userIdHeaderSchema`, `userSummarySchema`                                                                            | `schemas/auth.ts`, `schemas/user.ts` | The mock-auth header and the user shown in the switcher                                                                                                                |

## 3. Web: reusable pieces (`apps/web/src`)

### Styles and variants

All reusable styles are [cva](https://cva.style) variants in **`components/ui/variants.ts`**: `buttonVariants`, `textLinkVariants`, `fieldVariants`, `badgeVariants`, `alertVariants`, `cardVariants`, `mutedTextVariants` (secondary text such as codes and notes). Brand colours are theme tokens in `index.css` (`--color-brand`).

- Change a look once, in `variants.ts`; every component using it follows.
- Pick a look with props (`variant`, `size`, `tone`, `padding`). `className` is only for one-off layout (margin, width, grid), never colours.
- A new look (e.g. an amber badge for "Pending") is a new variant in `variants.ts`, not a hand-written class string in a feature.
- When an element is not one of the components (e.g. a `<dl>` or `<section>`), apply the variant function to it: `className={cardVariants()}`.

### Page building blocks

| Piece                                      | File                         | Use it for                                                                 |
| ------------------------------------------ | ---------------------------- | -------------------------------------------------------------------------- |
| `PageHeader`                               | `components/page-header.tsx` | Every page's title, description, right-hand actions and optional back link |
| `LoadingState`, `ErrorState`, `EmptyState` | `components/page-states.tsx` | The three states every data view must show (error has a retry button)      |
| `NavigationNotice`                         | `components/notice.tsx`      | Success message after navigating: `navigate(to, { state: { notice } })`    |
| `DetailList`, `DetailItem`                 | `components/detail-list.tsx` | Read-only record details pages (label/value grid)                          |
| `NoAccess`                                 | `components/access.tsx`      | Replaces a page the current role may not use                               |
| `ViewOnlyHint`                             | `components/access.tsx`      | Tells read-only users which role can make changes                          |

### Lists

| Piece                                | File                                          | Use it for                                                                                                                                                                                            |
| ------------------------------------ | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DataTable` + `Column`               | `components/data-table/data-table.tsx`        | Every list: sortable headers, pagination, loading/empty/error built in                                                                                                                                |
| `Table` + `Column`, `tableCellClass` | `components/data-table/table.tsx`             | A plain table inside a page or form (e.g. requisition lines, editable or read-only), with an optional footer row (use `tableCellClass` on its cells) and optional sorting. `DataTable` is built on it |
| `DateRangeFilter`                    | `components/data-table/date-range-filter.tsx` | From/to date filter for lists; pass `update` from `useListQuery` as `onChange`                                                                                                                        |
| `Pagination`                         | `components/data-table/pagination.tsx`        | Used by DataTable; reuse only for non-table lists                                                                                                                                                     |
| `SearchInput`                        | `components/data-table/search-input.tsx`      | Debounced search box for lists                                                                                                                                                                        |
| `FilterSelect`                       | `components/data-table/filter-select.tsx`     | A filter dropdown ("All …" clears it), e.g. status or category                                                                                                                                        |
| `RecordActions`                      | `components/data-table/record-actions.tsx`    | Edit/delete icon buttons for a row; pass `editTo`/`onDelete` only when allowed                                                                                                                        |
| `useListQuery(schema)`               | `hooks/use-list-query.ts`                     | List state (page, search, sort, filters) kept in the URL, parsed with the shared schema                                                                                                               |

### Forms

| Piece                                                                    | File                                                                          | Use it for                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useRecordForm({schema, defaultValues, hints, onSubmit, fallbackError})` | `hooks/use-record-form.ts`                                                    | **Every create/edit form.** Shared-schema validation, server field errors on their fields, `fieldProps(name)` for a11y wiring, `errorOf`/`hintOf`, `serverError`, and the unsaved-changes guard. `hints` may be a function of the current values (only then does the form re-render on every keystroke). Server errors may name nested fields (`lines.0.quantity`). Repeating rows use react-hook-form's `useFieldArray` on `form.control` (see `requisition-form.tsx`). Never call `useForm` in a feature |
| `FormActions`                                                            | `components/form-actions.tsx`                                                 | Cancel + submit buttons and the unsaved-changes dialog for a record form                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `FormField` (`labelHidden`)                                              | `components/ui/form-field.tsx`                                                | Label + control + hint + error (use with `fieldProps`)                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `Input`, `Textarea`, `NativeSelect`                                      | `components/ui/input.tsx`                                                     | Form controls                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `useUnsavedChangesGuard` + `UnsavedChangesDialog`                        | `hooks/use-unsaved-changes-guard.ts`, `components/unsaved-changes-dialog.tsx` | Built into `useRecordForm`/`FormActions`; use directly only for non-record forms                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ApiError.fieldErrors`                                                   | `lib/api-client.ts`                                                           | Server 400/409 field errors (`useRecordForm` maps them)                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

### Controls and dialogs

| Piece                    | File                                      | Use it for                                                                                                                                                                        |
| ------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                 | `components/ui/button.tsx`                | Actions. `variant`: default, outline, danger, danger-outline, ghost, danger-ghost; `size`: default, sm, icon                                                                      |
| `ButtonLink`             | `components/ui/button-link.tsx`           | Navigation that looks like a button (same props as `Button`). Never hand-style a `Link`                                                                                           |
| `ConfirmDialog`          | `components/ui/confirm-dialog.tsx`        | Every confirmation. `confirmVariant`: danger (default, delete/discard) or default (approve/submit); `cancelLabel`, `pendingLabel`/`isPending`, `error`. Focus trapped, Esc closes |
| `Badge`                  | `components/ui/badge.tsx`                 | Status pills, `tone`: green, slate, red, blue, amber. Wrap per status type to map status → tone                                                                                   |
| `RecordStatusBadge`      | `components/record-status-badge.tsx`      | Active/Inactive pill for master data                                                                                                                                              |
| `RequisitionStatusBadge` | `components/requisition-status-badge.tsx` | Requisition status pill (lists, details, approvals, dashboard)                                                                                                                    |
| `DeleteRecordDialog`     | `components/delete-record-dialog.tsx`     | Delete confirmation for any record with `id` and `name`; pass the delete mutation                                                                                                 |
| `Alert`                  | `components/ui/alert.tsx`                 | Coloured message box, `tone`: error (role=alert) or success (role=status); `padding`. Used by form errors, `ErrorState`, `NavigationNotice`                                       |
| `Card`                   | `components/ui/card.tsx`                  | White bordered surface, `padding`: default or none (tables)                                                                                                                       |
| `TextLink`, `TextAnchor` | `components/ui/text-link.tsx`             | Underlined links: `TextLink` for in-app routes, `TextAnchor` for mailto:, tel: and other sites                                                                                    |
| `Skeleton`               | `components/ui/skeleton.tsx`              | Loading placeholders                                                                                                                                                              |

### Data, user and formatting

| Piece                                               | File                                               | Use it for                                                                                                                                                                                                                                    |
| --------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createRecordApi(resource, schema, { listSchema })` | `lib/record-api.ts`                                | All query hooks for a REST resource: `useList`, `useOne`, `useCreate`, `useUpdate`, `useDelete`, and `useAction(name)` for workflow steps (POST `/:id/<name>`). `listSchema` when lists return a summary (see `features/requisitions/api.ts`) |
| `useActiveItems`, `useActiveVendors`                | `features/items/api.ts`, `features/vendors/api.ts` | Active records by name for pickers (requisition and PO forms)                                                                                                                                                                                 |
| `useMasterDataPermissions`                          | `hooks/use-master-data-permissions.ts`             | `{canEdit, canDelete}` for vendors and items                                                                                                                                                                                                  |
| `apiGet`, `apiWrite`, `apiDelete`, `toQueryString`  | `lib/api-client.ts`                                | All HTTP calls; responses are parsed with the shared schema                                                                                                                                                                                   |
| `useCurrentUser`                                    | `lib/current-user-context.ts`                      | The acting demo user and role                                                                                                                                                                                                                 |
| `formatDate`, `formatMoney`                         | `lib/format.ts`                                    | "5 Dec 2026" (India time, from a date or a timestamp); "₹1,25,000.00" from a money string (exact, no floats)                                                                                                                                  |
| `describeRoles`                                     | `lib/roles.ts`                                     | "Admin or Purchase officer" from a role list                                                                                                                                                                                                  |
| `cn`                                                | `lib/utils.ts`                                     | Merging Tailwind classes                                                                                                                                                                                                                      |

### Tests

| Piece                                          | File                 | Use it for                                                                            |
| ---------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------- |
| `renderPage(page, {role, path, route})`        | `test/render.tsx`    | Render a page in a data router with a chosen role; other routes show "Navigated away" |
| `mockFetch`, `jsonResponse`, `urlOf`, `pageOf` | `test/fetch-mock.ts` | Stub API responses; `pageOf(rows)` builds a one-page list                             |

## 4. API: reusable pieces (`apps/api/src`)

| Piece                                                                                                                      | File                         | Use it for                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `currentUser`                                                                                                              | `middleware/current-user.ts` | Mock auth from `x-user-id`; add to every feature router                                                                                   |
| `requireRole(roles)`                                                                                                       | `middleware/require-role.ts` | Role checks, with the shared role lists                                                                                                   |
| `validate({ params, query, body })`, `validated(req, part, schema)`                                                        | `middleware/validate.ts`     | Validate input with shared schemas; read the parsed value in controllers                                                                  |
| `AppError` subclasses (`ValidationError`, `NotFoundError`, `ForbiddenError`, `ConflictError`, `InvalidTransitionError`, …) | `lib/errors.ts`              | Throw these; the error handler builds the envelope                                                                                        |
| `toSkipTake`, `pageMeta`                                                                                                   | `lib/pagination.ts`          | Server-side pagination for every list                                                                                                     |
| `withWriteErrors(write, {onUnique, onNotFound})`, `fieldConflict`, `isUniqueViolation`, `isRecordNotFound`                 | `lib/prisma-errors.ts`       | Turn Prisma errors into 409 (on a form field) and 404                                                                                     |
| `activeRecord(id)`, `softDeleteData()`                                                                                     | `lib/soft-delete.ts`         | Soft delete: filter deleted rows in the same statement as each read/write                                                                 |
| `nextDocumentNumber(tx, prefix)`, `formatDocumentNumber`                                                                   | `lib/document-number.ts`     | Yearly document numbers (PR-2026-0007, PO-…) from one atomic statement, inside the creating transaction so a failed create uses no number |
| `lineTotal`, `sumAmounts`, `moneyString`, `quantityString`                                                                 | `lib/money.ts` (API)         | Totals with `Prisma.Decimal` (half-up to the paisa) and their JSON strings                                                                |
| `searchFields(fields, search)`, `searchConditions`, `containsText`                                                         | `lib/search.ts`              | Case-insensitive search across columns in a list `where`                                                                                  |
| `prisma`                                                                                                                   | `lib/prisma.ts`              | The Prisma client (pg adapter)                                                                                                            |
| `withoutUndefined`                                                                                                         | `lib/objects.ts`             | Partial updates under `exactOptionalPropertyTypes`                                                                                        |
| `createDepartment`, `createUser`, `vendorInput`, `createVendor`, `itemInput`, `createItem`                                 | `test/factories.ts`          | Test data in API tests                                                                                                                    |

Patterns to copy from the items module (`modules/items/items.service.ts`): `toItem` maps a row to the API shape (Decimal → 2-decimal string), list `where` built in one function, `id` as the tie-breaker in `orderBy`, every write wrapped in `withWriteErrors`.

Patterns to copy from the requisitions module (`modules/requisitions/`) for documents with a workflow: a separate `*-workflow.ts` with one `transition…(tx, {id, action, user, check, data})` that checks owner and state table, then updates with the old status in the `where` (two simultaneous actions: one wins, the other gets 409); `*-references.ts` checks referenced items and vendors in two queries; `select` objects shared by list and details.

## 5. Infrastructure (wired once, rarely touched)

| Piece              | File                                                                  | What it does                                                                                                                                   |
| ------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| App shell and nav  | `apps/web/src/components/layout/app-layout.tsx`                       | Header, nav links, page container. Add each new feature's nav link here                                                                        |
| Demo user switcher | `apps/web/src/components/layout/user-switcher.tsx`                    | Picks the acting demo user                                                                                                                     |
| Current user state | `apps/web/src/lib/current-user-provider.tsx`, `lib/user-storage.ts`   | Loads users, remembers the choice in localStorage                                                                                              |
| Query client       | `apps/web/src/lib/query-client.ts`                                    | TanStack Query defaults                                                                                                                        |
| Logging            | `apps/api/src/lib/logger.ts`, `lib/http-logger.ts`                    | pino logger and request logs (no PII)                                                                                                          |
| Errors and 404     | `apps/api/src/middleware/error-handler.ts`, `middleware/not-found.ts` | Builds the error envelope; unknown API routes                                                                                                  |
| Routes             | `apps/web/src/router.tsx`                                             | Every feature page is loaded on first visit with `lazyPage()`; add new pages here. `NavigationProgress` in the layout shows while a page loads |
| SPA serving        | `apps/api/src/lib/web-app.ts`                                         | Serves the built web app from the API in production                                                                                            |
| Health             | `packages/shared/src/schemas/health.ts`                               | `/api/health` response                                                                                                                         |

## 6. Feature checklist

Before starting a feature, check sections 2–5 for pieces to reuse. After building it, run the full **[stage checklist](STAGE_CHECKLIST.md)**.
