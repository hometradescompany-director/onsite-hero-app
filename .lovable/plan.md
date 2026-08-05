# Fuzzing the BigQuery write-SQL guard

Add a generative (fuzz) test suite that randomly assembles SQL strings — parameterized reads, hidden write verbs, comments, string literals, quoted identifiers — and asserts the read-only guard stays fail-closed: any generated statement containing a write verb anywhere is refused at the policy stage before any network call, while generated pure reads are always allowed.

## What gets built

New file: `src/modules/cloud/providers/read-only-guard.fuzz.test.ts`

1. **Grammar-based generator** (seeded, deterministic PRNG so failures reproduce):
   - read cores: `SELECT`, `WITH ... SELECT`, subqueries, aggregates
   - parameter placeholders: `@named` and positional `?`, in projections, `WHERE`, `LIMIT`
   - noise fragments: `-- line comments`, `# hash comments`, `/* block comments */`, single/double/triple-quoted string literals, backtick identifiers, random whitespace (tabs, newlines, repeated semicolons), mixed casing
   - write verbs: DROP, DELETE, TRUNCATE, ALTER, CREATE, INSERT, UPDATE, MERGE, GRANT, REVOKE

2. **Property 1 — fail-closed:** for N generated cases (≈500) where a write verb is injected anywhere (including inside comments, string literals, identifiers, or split across newlines), `assertReadOnly` throws with `code: "permission_denied"` and `stage: "policy"`. Failure output prints the seed and the offending SQL.

3. **Property 2 — reads still allowed:** for N generated pure-read cases built only from read tokens, parameters and verb-free noise, `assertReadOnly` does not throw. The generator's read vocabulary is filtered against the same verb list so it can never accidentally emit a write token.

4. **Property 3 — refusal costs nothing:** a sample of generated write cases routed through `bigQueryProvider.query()` (with `fetch` stubbed and no budget snapshot loaded) must reject at the policy stage with `fetch` never called — proving the guard runs before governance and I/O.

5. **Regression corpus:** any case a run finds interesting is pinned as an explicit literal case so it is re-run every build.

## Technical notes

- Pure unit-level: reuses the existing mocking style from `adapter-suite.test.ts` (`vi.mock` of `google/auth.server`, `vi.stubGlobal("fetch", ...)`); no live credentials or network.
- The file lives under `src/modules/cloud/**`, so it is picked up automatically by `vitest.cloud.config.ts` and the CI coverage gate — no config change needed.
- `src/modules/cloud/__tests__/coverage-gate.test.ts` gets the new filename added to its required-suites list so the fuzz suite cannot be silently deleted.
- No production code changes: the guard's deliberately conservative regex behaviour is pinned, not altered.
