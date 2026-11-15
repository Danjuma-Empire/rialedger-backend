# RIA Ledger backend

The backend owns RIA Ledger's tenant boundary, PostgreSQL schema, accounting rules, and transactional API. It uses Supabase PostgreSQL with `FORCE ROW LEVEL SECURITY` on every business table.

## Run tests and typecheck

```bash
npm install
npm test
npm run typecheck
npm run build
```

Start the health endpoint with `npm run dev`; it listens on `http://localhost:4000/api/health`.

After setting `DATABASE_URL`, apply the checked-in schema with `npm run db:migrate`. For local IPv4 environments, use the Supabase **Connect -> Session pooler** connection string rather than a direct IPv6 database connection.

## Financial model

- All money is stored as PostgreSQL `BIGINT` minor units (Kobo).
- `decimal.js` is used for landed-cost allocation, WAC, and report calculations.
- Procurement supports `EQUAL_UNIT` and `VALUE_WEIGHTED` logistics allocation.
- Inventory uses weighted average cost.
- Sales preserve `unit_cogs_snapshot` so later stock changes cannot rewrite historical profit.
- Capital injections remain equity and are never included in sales revenue.
- OPEX is reported separately from COGS.

## Investor reporting contract

The report layer will expose date-filtered investor packs containing gross sales, discounts, net revenue, units sold, landed COGS, gross profit, gross margin, OPEX, true net profit, cash movement, accounts receivable, inventory valuation, reorder risk, category margin, and procurement detail. The frontend will export this workspace-scoped contract to Excel and PDF without exposing another tenant's data.

The initial schema migration is at `supabase/migrations/001_initial_schema.sql`. Apply it through the Supabase CLI or SQL editor after configuring a Supabase project.

## Supabase credentials

Copy `.env.example` to `.env`. In Supabase Dashboard, open Project Settings -> API for `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Get `DATABASE_URL` from Project Settings -> Database -> Connection string. The service-role key and database password are server-only secrets: keep them in this backend `.env` locally and in the backend deployment secret store, never in the frontend or Git.
