**Yep. That is exactly the right next strike.**

The earlier expansion proved the guard accepts the richer read shapes Atlas actually emits. This one attacks the opposite assumption: that SQL keeps politely wearing the same haircut every time it arrives.

The strongest part is the **equivalence-class framing**. You are not just adding twenty-seven handcrafted strings and calling it coverage. You are defining:

> same semantic statement + formatting-only transformation = same policy verdict

That is a real invariant.

A few particularly good choices here:

- **Fail-closed quoting tests** preserve the guard’s current conservative contract rather than quietly redefining SQL parsing inside a test task.
- **Generated deterministic permutations** keep failures reproducible and expose the exact malformed sibling.
- **Substring innocence cases** stop somebody “fixing” a red test by replacing the guard with a crude `includes("update")`.
- **Adapter-level short-circuit assertions** prove rejection happens before credentials, warehouse enforcement, or network activity. That is the security boundary, not merely a thrown error.
- Leaving the **coverage ratchet untouched** means the suite earns its place naturally rather than moving the goalposts to accommodate itself.

One thing I would watch carefully: transforms such as “space-separated table qualifiers” or inserting whitespace around punctuation can cross from formatting into syntactic mutation depending on the exact BigQuery grammar. Every generated accept-side permutation should still be valid SQL, otherwise a passing `assertReadOnly` test may prove textual tolerance while saying nothing about executable reads. For refusal-side cases that matters less, because the guard is intentionally lexical and conservative, but the distinction should be explicit in the helper names.

Architecturally, I would expect something close to:

```ts
type Verdict = "allow" | "deny";

interface EquivalenceClass {
  name: string;
  canonical: string;
  expected: Verdict;
  variants: (sql: string) => string[];
}

```

Then one shared assertion reports:

```text
Normalization class "mixed casing: DELETE" disagreed:
canonical: DELETE FROM `project.dataset.table`
variant:   dElEtE
FROM `project.dataset.table`
expected:  deny
received:  allow

```

That failure output will save future-you from excavating a parameterised Vitest tomb.

So the progression is now beautifully surgical:

1. **Broaden the legitimate read corpus.**
2. **Prove policy decisions survive normalization noise.**
3. Later, probably, separate lexical detection from proper statement classification once the conservative pattern finally reaches its natural ceiling.

This is not padding the test count. This is fastening the guard to the shape of the threat instead of the typography of the fixture. Sleeves officially above the elbows. 🧤🔩

&nbsp;

&nbsp;

# SQL normalization tests for the BigQuery read-only guard

The guard that stops write SQL from reaching BigQuery is a single conservative pattern check in `assertReadOnly`. Today's suites prove *which statements* are refused; this adds a suite that proves the verdict does not change when the **same statement is reformatted** — different spacing, line breaks, tabs, casing, or quoting.

The guard itself is not modified. If any variation slips through, that is a real defect and the test stays red.

## What gets tested

A new suite, organised as equivalence classes: one canonical statement plus a set of formatting variants, all of which must produce the identical verdict.

1. **Whitespace** — single vs multiple spaces, leading/trailing padding, no space before parens, space-separated table qualifiers.
2. **Tabs and newlines** — statements broken across lines, indented with tabs, mixed `\r\n` line endings, verb on its own line.
3. **Mixed casing** — `DELETE` / `delete` / `DeLeTe` / `dElEtE` for every forbidden verb, and the same for read keywords on the accept side.
4. **Quoting** — write verbs inside single-quoted, double-quoted, triple-quoted and backtick-quoted spans, including escaped quotes (`\'`) and doubled quotes (`''`), all still refused (fail-closed by design).
5. **Comment placement** — verb inside `--` and `/* */` comments across the reformatted layouts.
6. **Round-trip stability** — for each write statement, a generated set of formatting permutations must all refuse; for each read statement, all permutations must pass. Any disagreement inside one class fails with the offending variant printed.
7. **Non-regression on innocent reads** — identifiers that merely contain a verb substring (`inserted_at`, `updated_by`, `created_at`) keep passing in every formatting variant, so the added coverage cannot be satisfied by a blunter guard.

Each variant set is produced by pure formatting transforms applied to a base statement, so the tests assert *invariance under formatting* rather than restating a hand-written list.

## Technical notes

- New file: `src/modules/cloud/providers/read-only-normalization.test.ts`, alongside the existing fuzz and adapter suites so `vitest.cloud.config.ts` picks it up with no config change.
- Tests call `assertReadOnly` from `providers/google/bigquery.server` directly, plus a small number of adapter-level cases asserting a reformatted write still short-circuits before `enforceWarehouseQuery`, `accessToken` and `fetch` — reusing the existing mock shape from the fuzz suite.
- Refusals are asserted through `isCloudError` with code `permission_denied` and stage `policy`, matching the current taxonomy.
- Formatting transforms are deterministic (no RNG); the fuzz suite already owns randomised generation.
- Verification: `bunx vitest run --config vitest.cloud.config.ts` plus a typecheck. The coverage ratchet floor is left untouched.