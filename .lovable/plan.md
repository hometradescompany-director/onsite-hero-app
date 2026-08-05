# Expand the BigQuery read-only allowlist coverage

Today the fuzz suite's "pure read" generator only ever produces one shape: a single
`SELECT ... FROM ... [tail]`. That means the guard's acceptance side is barely
exercised — the richer read shapes Atlas actually sends (CTEs, set operations,
window functions) are never generated, so a future tightening of the guard could
start refusing legitimate analytics queries without a single test going red.

This work widens the accepted-read corpus and proves those shapes still pass.

## What gets covered

Four families, as requested, plus the set operations that naturally travel with them:

- CTEs / `WITH` — single CTE, multiple comma-separated CTEs, a CTE referenced twice,
  nested `SELECT` inside the CTE body.
- `UNION` — `UNION`, `UNION ALL`, `UNION DISTINCT`, and `EXCEPT DISTINCT` /
  `INTERSECT DISTINCT` between two branches.
- `ORDER BY` / `LIMIT` — multi-key ordering, `ASC`/`DESC`, `LIMIT`, `LIMIT … OFFSET`,
  and ordering applied to a set-operation result.
- Window functions and grouping — `ROW_NUMBER() OVER (PARTITION BY … ORDER BY …)`,
  `GROUP BY … HAVING`, since these are the other common shape in the same queries.

## Verified up front

I ran each of these families against the live guard regex before writing this plan.
All of them pass today — including deliberately awkward ones like a column named
`created_at`/`updated_at`, a CTE named `updates`, and an alias `AS merged`. So this
is coverage that locks in current correct behaviour, not a bug fix.

Three adjacent shapes are **refused** by the guard today and will stay refused:

- a delimited identifier that is exactly a write verb, e.g. `` `atlas-data.registry.create` ``
- a bare column named `delete`
- a write verb appearing inside a string literal, e.g. `WHERE label = 'update'`

Those refusals are the guard being deliberately conservative, and the existing
refusal property asserts them directly. They will **not** be added to the allowlist —
doing so would contradict that property. The plan records them as a documented,
intentional boundary instead.

## How it will be built

1. **Add a read-shape dimension to the generator, valid by construction.**
   `generatePureRead` gains a shape picker (`simple`, `cte`, `multi_cte`, `set_op`,
   `windowed`). Each shape is assembled from typed fragments rather than string
   concatenation, so the output is always valid BigQuery Standard SQL:
   - set-operation branches are generated from one shared column list, so both
     branches have identical arity and compatible types;
   - `ORDER BY` / `LIMIT` are only emitted at the outer statement level (never
     inside a `UNION` branch), and `OFFSET` only ever follows a `LIMIT`;
   - window functions appear only in the select list, never in `WHERE`;
   - `HAVING` is only emitted when a `GROUP BY` is present, and grouped queries
     only select grouping keys or aggregates;
   - `WITH` clauses always define every CTE they reference, before use.
   The independent oracle stays: any generated read that trips `containsWriteVerb`
   is discarded and regenerated, so accidental concatenation can never be scored
   as a false positive.

2. **Guarantee family coverage in every run.** Shape selection is not left to
   chance. The per-iteration shape is chosen by round-robin over the family list
   offset by a seeded draw, so with the default `READ_ONLY_FUZZ_CASES` every
   family is generated at least once (and the suite asserts that afterwards:
   each family's count must be > 0). The seeded `mulberry32` stream still drives
   all content choices, so `READ_ONLY_FUZZ_SEED` reproduces a run exactly.

3. **Report per-family counts in diagnostics.** The failure header gains a
   `families` line listing generation counts per shape
   (`simple=… cte=… multi_cte=… set_op=… windowed=…`) plus the failing case's own
   family, so a red run says immediately which shape family broke and how much of
   the corpus each family contributed.

4. **Add a fixed named corpus.** Alongside the randomised shapes, a table-driven
   `it.each` runs ~20 hand-written named queries ("single CTE", "two CTEs, one
   reused", "UNION ALL with ORDER BY and LIMIT", "LIMIT with OFFSET", "window
   function over partition", "GROUP BY with HAVING", "column named created_at",
   "CTE named updates", …). Each asserts `assertReadOnly` does not throw, so a
   regression names the exact pattern that broke.

5. **Add a documented-boundary test.** A small `it.each` asserting the three
   shapes above *are* refused, with a comment explaining this is intentional
   conservatism. These refusals are not weakened and the production guard is not
   touched.

6. **Extend the negative control.** The existing "a pure read does reach
   governance, auth and fetch" test is parameterised over one query per shape
   family, proving a CTE and a UNION query reach `enforceWarehouseQuery`,
   `accessToken` and `fetch` rather than being short-circuited.

7. **Verify.** Run the suite at default scale, then a deep pass with
   `READ_ONLY_FUZZ_CASES=5000`, then the full cloud suite against its coverage
   gate, then `tsgo --noEmit`.

## Technical notes

- Single file touched: `src/modules/cloud/providers/read-only-fuzz.test.ts`. No
  production code changes — the guard in `bigquery.server.ts` is not modified,
  and the three conservative refusals stay refused.
- Determinism is preserved: shape selection and content both derive from the same
  seeded stream, so `READ_ONLY_FUZZ_SEED` still reproduces a run exactly.
- No new registration needed; the file is already listed in the cloud coverage gate.
- Fixed-corpus cases run unconditionally and do not consume fuzz iterations, so the
  `READ_ONLY_FUZZ_CASES` budget still means what it means today.
