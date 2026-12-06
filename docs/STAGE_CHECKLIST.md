# Stage checklist

Run this **after every stage** (each step in `docs/PLAN.md` section 7) before calling it done. A stage is done only when every item is ticked or marked N/A with a reason.

Record the result in that step's section of `docs/PROGRESS.md`:

```
- [x] Stage checklist passed (YYYY-MM-DD): automated ✅, manual 1–9 ✅ (N/A: 4b — no forms in this step)
```

## Part 1. Automated: `npm run verify`

One command, run from the repo root. It must end with no errors.

| Check               | What it proves                                                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `format:check`      | Prettier formatting                                                                                                                                                                                                 |
| `lint`              | ESLint strict rules: no `any`, no unused code, no `console`, hook rules                                                                                                                                             |
| `typecheck`         | Strict TypeScript in every workspace                                                                                                                                                                                |
| `check:conventions` | No colour classes, raw `<button>`/`<a>`/`<h1>` or styled `<Link>` in feature code; every form has the unsaved-changes guard; every page has a test; every shared file is listed in `docs/CODEMAP.md`; no TODO/FIXME |
| `test`              | **The full suite** (shared, API against Postgres, web), so existing features are proven unaffected                                                                                                                  |
| `build`             | Production build of all three packages                                                                                                                                                                              |

Then, with the dev stack running (`docker compose up`), run **`npm run check:dev`**: the running dev server must compile every web module. If `package-lock.json` changed during the stage, first run `docker compose restart app`, because the container installs packages only when it starts.

For steps that touch the image or start-up: also `docker compose -f docker-compose.prod.yml up --build` and open http://localhost:8080.

## Part 2. Manual: needs judgement

### 1. Reuse first

- [ ] Read `docs/CODEMAP.md` **before** building; reused what exists (table, search, dialogs, page header, form pieces, alerts, cards, badges…).
- [ ] Nothing in a feature folder duplicates a shared piece. Anything a second feature would need was moved to a shared folder.
- [ ] `docs/CODEMAP.md` lists every new or changed shared piece and its props.

### 2. Styles and variants

- [ ] Looks are chosen with props (`variant`, `size`, `tone`, `padding`); `className` is used only for layout.
- [ ] Any new look was added as a variant in `components/ui/variants.ts`, not hand-written.
- [ ] Checked in the browser: matches the existing screens (spacing, colours, buttons, focus rings).

### 3. Every role

- [ ] Walked through the feature as **each** of the 5 roles using the user switcher.
- [ ] Every role sees something useful; read-only roles get a details view and `ViewOnlyHint`; forbidden pages show `NoAccess`.
- [ ] The API enforces the same rules (403 tested), using the shared role lists in `packages/shared/src/permissions.ts`.

### 4. Screens

- [ ] **a. Lists:** `DataTable` + `useListQuery` with search, sort, filters, pagination, and loading, empty and error (with retry) states.
- [ ] **b. Forms:** shared schema; server field errors on the field; submit disabled while saving; `useUnsavedChangesGuard` (Cancel, links, Back, tab close); success notice after saving.
- [ ] **c. Details:** a read-only page reachable from the list, using `PageHeader` + `DetailList`.
- [ ] **d. Confirmations:** every delete, discard, approve or reject goes through `ConfirmDialog` (`danger` for destructive, `default` otherwise), with the server error shown in the dialog.

### 5. Accessibility

- [ ] Every control has a label; hints and errors are linked with `aria-describedby`.
- [ ] Everything works from the keyboard; dialogs trap focus and close with Esc; focus is visible.

### 6. API and data

- [ ] Inputs validated with shared schemas; controllers thin; rules in services.
- [ ] Failure paths tested: 400, 401, 403, 404, 409.
- [ ] Multi-row writes run in one transaction; checks and writes are not split across queries where a race could slip in.
- [ ] Money is Decimal, totals computed on the server. Lists paginate on the server with whitelisted sort fields, no N+1 queries.
- [ ] Errors use the `{error:{code,message,details}}` envelope with the right status; no stack traces or Prisma internals leak. Logs carry no secrets or PII.
- [ ] PR/PO status changes go only through the workflow modules (illegal transition → 409).
- [ ] Schema changes ship with a migration; the seed is still idempotent and covers the new data.

### 7. Self-review

- [ ] Read the whole diff as if someone else wrote it: names, small functions, no dead code, comments explain why.
- [ ] No `eslint-disable` without a one-line reason. Tests are deterministic (DB truncated per test, no real clock, no order dependence).
- [ ] Looked for edge cases: empty values, deleted or inactive records, concurrent edits, very long text.
- [ ] Fixed what was found, or listed it under risks.

### 8. Docs and hygiene

- [ ] `docs/PROGRESS.md` updated (step ticked, this checklist recorded, anything deferred noted).
- [ ] `docs/DECISIONS.md` updated if a decision or trade-off changed; `docs/PLAN.md` routes/endpoints match what was built.
- [ ] No secrets committed; new env vars added to `.env.example` and README.
- [ ] Project wording rule checked across the repo.
- [ ] Conventional Commits; nothing pushed unless asked.

### 9. Hand-over

- [ ] Report: what was done, which checklist items passed, how to check it in under 2 minutes, risks.
- [ ] Stop and wait for the owner's demo before starting the next step.
