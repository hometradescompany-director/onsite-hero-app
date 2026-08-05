# Verify write-SQL rejections short-circuit before governance, budget and network

## What the code does today (verified by reading the files)

Rejection happens in `assertReadOnly()`, the very first statement of
`bigQueryProvider.query()` in `src/modules/cloud/providers/google/bigquery.server.ts`.
Because it throws synchronously, the query never reaches:

- `enforceWarehouseQuery()` (runtime governance gate in `lib/enforcement.server.ts`)
- `accessToken()` (credential mint)
- `fetch()` (network)
- `noteSpend()` (spend accrual)

`runGovernedQuery()` in `lib/console.server.ts` then catches the error and writes
exactly one `cloud_usage_events` row with `error_code: "permission_denied"`,
`estimated_cost_aud: 0`, `success: false`, and emits `cloud.call.refused` — no
`cloud.budget.exceeded`.

One honest caveat: the console wrapper reads integration rows and budget settings
(`ensureIntegrationRows`, `readBudgetSettings`, `readSpendRollup`,
`publishEnforcementSnapshot`) *before* calling the adapter. So the adapter-level
governance gate is untouched, but console-level budget resolution does run on the
rejected path. That ordering is a design question, not a bug — the plan surfaces it
rather than silently changing behaviour.

Existing coverage already asserts `fetch` is never called and that exactly one
ledger row is written (`providers/adapter-suite.test.ts`, `lib/refusal-emissions.test.ts`).
What is *not* asserted is that the governance gate, the budget snapshot loader and
the token mint are never entered.

## Proposed work

1. Add a focused spec `src/modules/cloud/providers/rejection-shortcircuit.test.ts` that,
   for a representative set of write statements (DROP / INSERT / UPDATE / MERGE /
   stacked `SELECT 1; DELETE`), spies on:
   - `enforceWarehouseQuery` — expect 0 calls
   - `currentSnapshot` / `loadBudgetSnapshot` — expect 0 calls
   - `accessToken` — expect 0 calls
   - `fetch` — expect 0 calls
   - `noteSpend` — expect 0 calls
2. Add a console-level assertion in the same spec (or extend
   `lib/refusal-emissions.test.ts`) that a rejected write writes exactly one
   `cloud_usage_events` row, with the exact expected field shape, and no rows in
   any other table.
3. Add a negative control: one legal `SELECT` that proves the same spies *are*
   called, so the assertions can't pass vacuously.
4. Report the console-level budget-read ordering finding. No behaviour change unless
   you want the `assertReadOnly` check hoisted into `runGovernedQuery` ahead of
   `ensureIntegrationRows`, which would make the rejection path touch nothing but
   the ledger. That hoist is offered as an optional follow-up, not included here.

## Technical notes

- Spies use `vi.spyOn` on the module exports plus `vi.stubGlobal("fetch", ...)`,
  matching the pattern already used in `adapter-suite.test.ts`.
- No source files change in steps 1-3; this is verification only.
- Run with the existing cloud vitest config (`vitest.cloud.config.ts`) so the new
  spec is inside the cloud coverage gate.
