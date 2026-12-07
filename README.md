# Procurement Management System

A working prototype covering vendors, items, purchase requisitions, approvals, purchase orders and a pending-purchase dashboard. See [docs/PLAN.md](docs/PLAN.md) for the plan and [docs/architecture.html](docs/architecture.html) for diagrams.

> Work in progress: Steps 1 to 8 are done. The full README arrives in Step 10.

## Run it with Docker (recommended)

Needs Docker Desktop.

```sh
cp .env.example .env
docker compose up
```

Open http://localhost:5173. The first start installs packages, applies migrations and seeds demo data. API and web reload when you edit files.

## Run it without Docker

Needs Node 24+ and a PostgreSQL 16 server with two databases: `procurement` and `procurement_test`.

```sh
cp .env.example .env        # then point the two URLs at your server
npm install
npm run db:migrate
npm run db:seed
npm run dev                 # API on :3000, web on :5173
```

## Run the production image locally

```sh
docker compose -f docker-compose.prod.yml up --build
```

Open http://localhost:8080. This is the same image that will be deployed: one container serves the website and the API, applies migrations and seeds demo data on start. It uses its own database, separate from the development one.

## Environment variables

| Variable                     | Required | Default       | Purpose                                                      |
| ---------------------------- | -------- | ------------- | ------------------------------------------------------------ |
| `DATABASE_URL`               | yes      | –             | Postgres connection string for the app                       |
| `TEST_DATABASE_URL`          | tests    | –             | Separate Postgres database used by `npm test` (it is wiped)  |
| `PORT`                       | no       | `3000`        | API port                                                     |
| `NODE_ENV`                   | no       | `development` | `development`, `test` or `production`                        |
| `LOG_LEVEL`                  | no       | `info`        | pino log level (`fatal` … `trace`, or `silent`)              |
| `APPROVAL_FINANCE_THRESHOLD` | no       | `50000`       | Requisitions above this total (₹) also need finance approval |

The API checks these at start-up and stops with a clear message if one is wrong.

## Scripts (repo root)

| Command                                         | What it does                                                                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                                   | API and web with hot reload                                                                                                                |
| `npm run verify`                                | Every automated gate: format, lint, typecheck, conventions, tests, build (see docs/STAGE_CHECKLIST.md)                                     |
| `npm run check:dev`                             | With `docker compose up` running: the dev server compiles every web module. After adding a package, run `docker compose restart app` first |
| `npm run lint` / `typecheck` / `test` / `build` | Quality gates (CI runs the same)                                                                                                           |
| `npm run format`                                | Prettier                                                                                                                                   |
| `npm run db:migrate` / `db:seed`                | Prisma migrations / idempotent demo data                                                                                                   |
| `npm run test:coverage`                         | Tests with a coverage summary and an HTML report per workspace (`coverage/`)                                                               |
| `npm run test:e2e`                              | Browser smoke test of the whole happy path, against the production image on port 8080 (start it first; set `E2E_BASE_URL` for another)     |

## Demo users

This prototype has no real sign-in: the user dropdown at the top is provided only for the prototype (the ⓘ beside it explains it). The user icon shows who is signed in, and the sign-out icon leads to a signed-out screen. The Approvals page has a "How approvals work" guide (the ⓘ beside its title).

| User                        | Role             | Department               | Decides                                                     |
| --------------------------- | ---------------- | ------------------------ | ----------------------------------------------------------- |
| Priya Sharma                | Requester        | Research and Development | Raises R&D requisitions                                     |
| Arjun Mehta                 | Requester        | Production               | Raises Production requisitions                              |
| Sneha Patil                 | Requester        | Quality Control          | Raises Quality Control requisitions                         |
| Karan Malhotra              | Requester        | Marketing                | Raises Marketing requisitions                               |
| Kavita Rao, Sameer Kulkarni | Manager          | Research and Development | Submitted R&D requisitions                                  |
| Rohan Iyer, Meera Nair      | Manager          | Production               | Submitted Production requisitions                           |
| Deepak Joshi                | Manager          | Quality Control          | Submitted Quality Control requisitions                      |
| Ritu Bansal                 | Manager          | Marketing                | Submitted Marketing requisitions                            |
| Neha Gupta, Farhan Qureshi  | Finance          | Finance                  | Manager-approved requisitions above ₹50,000, any department |
| Anita Desai                 | Admin            | Finance                  | Either step, any department (never their own)               |
| Vikram Singh                | Purchase officer | Finance                  | Raises purchase orders, receives goods, cancels orders      |

The route: Draft → Submitted → (manager) → Approved, or, above ₹50,000, → Manager approved → (finance) → Approved. A rejection at either step returns it to the requester, who edits and resubmits it. Each approve or reject decision gets an `APR-YYYY-NNNN` number.

Once approved, a purchase officer (or an admin) raises a purchase order from it (Purchase orders → New purchase order, or "Create purchase order" on the requisition), records goods as they arrive, and can print the order for the vendor. An order can be cancelled, with a reason, until something arrives; its requisition then goes back to Approved so it can be ordered again.

The bell at the top counts what is waiting for the current user: approvals for managers, finance and admins, approved requisitions to order for the purchase officer, and a requester's own rejected requisitions. Hover over it for a one-line summary; open it to see the oldest, with when each started waiting. The count stays until each is acted on, and a reminder appears when the page loads or the user changes.

The dashboard (the start page) shows what is waiting for approval, for an order and for delivery, with requisitions and orders by status; filter it by department and date.

The sample data is a cosmetics manufacturer's: raw materials, fragrances, packaging, lab supplies, production consumables and marketing materials from cosmetics suppliers. The seed fills about 15 requisitions waiting for each of the R&D managers, the Production managers and finance, plus a few for Quality Control and Marketing. Run `npm run db:seed` at any time: it adds what is missing and never changes or deletes what is there.

To start the demo data again from scratch on your machine, reset the development database: `npm exec -w apps/api -- prisma migrate reset --force && npm run db:seed` deletes everything in it, reapplies the migrations and reloads the sample data.

## Known limits and next steps

This is a prototype; these are deliberate limits, each a candidate for a next step:

- **Sign-in:** the user dropdown stands in for real sign-in (ADR-001, ADR-027).
- **Deliveries:** receiving adds to each line's received quantity; there is no record of each delivery (date, delivery note, who received it). A next step is a goods receipt per delivery with its own number.
- **One order per requisition at a time:** a requisition is ordered whole from one vendor; splitting it across vendors is not supported.
- **Dashboard:** current position only, no trends over time.
