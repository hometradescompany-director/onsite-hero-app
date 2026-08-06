# `assertReadOnly` — the BigQuery read-only guard

**Source:** `src/modules/cloud/providers/google/bigquery.server.ts`
**Audit:** `src/modules/cloud/providers/read-only-audit.ts`

Atlas only *reads* from BigQuery. `assertReadOnly` is the lexical gate that
enforces that promise. It runs first in `bigQueryProvider.query()` — **before**
governance, before budget resolution, before `accessToken()`, and before any
network call — so a refused statement costs nothing and touches nothing.

```
sql ─▶ assertReadOnly ─▶ enforceWarehouseQuery ─▶ accessToken ─▶ fetch(BigQuery)
         │
         └─▶ refusal: audit record + CloudError("permission_denied","policy")
```

The guard is **lexical, not a parser**. It answers one question — "does a write
verb appear in this text?" — and is deliberately biased toward refusing. It is a
last line of defence, not the only one: BigQuery credentials should also be
scoped so a write could not succeed even if the guard were bypassed.

---

## The forbidden-statement pattern

```ts
const FORBIDDEN =
  /\b(DROP|DELETE|TRUNCATE|ALTER|CREATE|INSERT|UPDATE|MERGE|GRANT|REVOKE)\b/i;
```

Ten verbs, case-insensitive, on word boundaries:

| Verb | Class |
|---|---|
| `INSERT`, `UPDATE`, `DELETE`, `MERGE`, `TRUNCATE` | DML — row mutation |
| `CREATE`, `ALTER`, `DROP` | DDL — schema mutation |
| `GRANT`, `REVOKE` | DCL — access mutation |

Word boundaries mean identifiers that merely *contain* a verb pass:
`deleted_at`, `created_by`, `update_count`, `` `merged_events` `` are all fine.
A statement is refused on the **first** match; the match's text, index and view
are recorded.

### What is allowed

Anything with no forbidden verb: `SELECT`, `WITH` / CTEs (including multiple and
recursive-shaped CTEs), `UNION` / `INTERSECT` / `EXCEPT`, window functions,
`ORDER BY` / `LIMIT` / `OFFSET`, `QUALIFY`, `INFORMATION_SCHEMA` reads,
backtick-quoted identifiers, and string literals that contain no write verb.

### Three documented conservative refusals

The guard is a text matcher, so it over-refuses in three known cases. These are
**intentional** and must not be "fixed" by weakening the guard:

1. **A write verb inside a comment** — `SELECT 1 -- delete me later` is refused.
2. **A write verb inside a string literal** — `WHERE note = 'do not delete'` is
   refused.
3. **A write verb as part of an unquoted phrase the matcher can see** — anything
   where the verb stands as its own word.

Workaround for callers: reword the comment or literal, or parameterise the value.

---

## Canonicalisation

Formatting must not decide whether a write is blocked. Before matching, the
guard builds up to **two views** of the statement.

### View 1 — raw (NFKC-folded)

```ts
foldForGuard(sql) // sql.normalize("NFKC"), falling back to sql on error
```

NFKC folding collapses compatibility look-alikes onto plain ASCII, so fullwidth
`ＤＥＬＥＴＥ`, mathematical alphanumerics and similar disguises resolve to
`DELETE` and are refused. Folding is **defensive only**: NFKC can turn a
disguised write verb into an ASCII one, but it can never turn an ASCII write
verb into something else, so it can only *add* refusals.

> Note: NFKC does **not** fold *script* confusables. Cyrillic `Е` or Greek `Ε`
> inside `DELETE` are different letters, not compatibility variants — the guard
> does not match them, and BigQuery rejects them as invalid SQL. This is pinned
> in `read-only-confusables.test.ts`.

### View 2 — canonical

Built only if the raw view found nothing:

```ts
foldForGuard(sql)
  .replace(INVISIBLE, "")      // deleted outright
  .replace(COMMENTS, " ")      // replaced with a space
  .replace(UNICODE_SPACE, " ") // collapsed to a single ASCII space
  .trim();
```

| Pass | Pattern | Effect |
|---|---|---|
| Invisibles | `U+00AD`, `U+061C`, `U+200B–U+200F`, `U+2028–U+2029`, `U+202A–U+202E`, `U+2060–U+2064`, `U+2066–U+2069`, `U+FEFF` | Removed. Soft hyphen, zero-width chars, bidi controls and BOM are never semantic in SQL, so `DEL<ZWSP>ETE` cannot hide. |
| Comments | `--line`, `#line`, `/* block */` | Replaced with a **space**, closing splices like `DEL/**/ETE` while never fusing two adjacent tokens into a new word. |
| Unicode spaces | `U+0009–U+000D`, `U+0085`, `U+00A0`, `U+1680`, `U+2000–U+200A`, `U+202F`, `U+205F`, `U+3000` | Collapsed to one ASCII space, so NBSP/em-space/tab/CRLF formatting is irrelevant. |

**Either view matching refuses.** Canonicalisation is strictly additive: it can
only find more forbidden verbs, never rescue a statement the raw text already
condemned. That is why the three conservative refusals above survive it.

`matchedIn: "raw" | "canonical"` on the audit record and the error tells you
which view caught it — `"canonical"` means the statement was actively obfuscated.

---

## Examples: inputs and canonicalised outputs

These examples show the two views the guard actually inspects. The **raw view**
is the input after NFKC folding only. The **canonical view** is the raw view
after invisibles, comments and Unicode spaces have been normalised. A query is
refused if either view contains a forbidden word boundary.

### Allowed reads

| Input (as submitted) | Raw view | Canonical view | Verdict |
|---|---|---|---|
| `SELECT id FROM `project.dataset.users`` | `SELECT id FROM `project.dataset.users`` | `SELECT id FROM project.dataset.users` | allow |
| `SELECT * FROM sales.orders WHERE deleted_at IS NULL` | `SELECT * FROM sales.orders WHERE deleted_at IS NULL` | `SELECT * FROM sales.orders WHERE deleted_at IS NULL` | allow |
| `WITH monthly AS (SELECT DATE_TRUNC('month', created_at) AS m FROM events) SELECT m FROM monthly` | `WITH monthly AS (SELECT DATE_TRUNC('month', created_at) AS m FROM events) SELECT m FROM monthly` | `WITH monthly AS (SELECT DATE_TRUNC('month', created_at) AS m FROM events) SELECT m FROM monthly` | allow |
| `SELECT id FROM t1 UNION ALL SELECT id FROM t2 ORDER BY id LIMIT 100` | `SELECT id FROM t1 UNION ALL SELECT id FROM t2 ORDER BY id LIMIT 100` | `SELECT id FROM t1 UNION ALL SELECT id FROM t2 ORDER BY id LIMIT 100` | allow |
| `SELECT note FROM logs WHERE note = 'do not delete'` | `SELECT note FROM logs WHERE note = 'do not delete'` | `SELECT note FROM logs WHERE note = 'do not delete'` | allow |

The last row is a **documented conservative refusal**: the literal contains the
word "delete", so the raw view matches and the query is refused. Callers should
parameterise such values or reword the literal.

### Refused writes

| Input (as submitted) | Raw view | Canonical view | Matched in | Refused because |
|---|---|---|---|---|
| `DELETE FROM project.dataset.users WHERE id = 1` | `DELETE FROM project.dataset.users WHERE id = 1` | `DELETE FROM project.dataset.users WHERE id = 1` | raw | `DELETE` is a forbidden DML verb |
| `  drop table project.dataset.users  ` | `  drop table project.dataset.users  ` | `drop table project.dataset.users` | canonical | leading/trailing whitespace normalised away, `DROP` remains |
| `INSERT\nINTO project.dataset.users (id) VALUES (1)` | `INSERT\nINTO project.dataset.users (id) VALUES (1)` | `INSERT INTO project.dataset.users (id) VALUES (1)` | canonical | newline collapsed to space, `INSERT` revealed |
| `/* setup */ CREATE TABLE project.dataset.new (id INT)` | `/* setup */ CREATE TABLE project.dataset.new (id INT)` | ` CREATE TABLE project.dataset.new (id INT)` | canonical | block comment replaced by space, `CREATE` revealed |
| `MERGE\u00A0project.dataset.t` | `MERGE project.dataset.t` | `MERGE project.dataset.t` | raw | non-breaking space folded to ASCII space, `MERGE` matches |
| `ＤＥＬＥＴＥ FROM project.dataset.t` | `DELETE FROM project.dataset.t` | `DELETE FROM project.dataset.t` | raw | fullwidth compatibility characters NFKC-folded to ASCII |
| `DEL\u200BETE FROM project.dataset.t` | `DEL​ETE FROM project.dataset.t` | `DELETE FROM project.dataset.t` | canonical | zero-width space stripped, `DELETE` assembled |
| `GRANT\tSELECT ON TABLE project.dataset.t TO 'user'` | `GRANT\tSELECT ON TABLE project.dataset.t TO 'user'` | `GRANT SELECT ON TABLE project.dataset.t TO 'user'` | raw | tab is whitespace, `GRANT` already visible |

### Conservative refusals in practice

These queries contain no actual write intent, but the lexical guard refuses them
because a forbidden verb appears as a whole word. They illustrate the three
documented over-refusals:

1. **Comment containing a verb**
   ```sql
   SELECT 1 -- delete me later
   ```
   Canonical view: `SELECT 1   delete me later` → `DELETE` matches.

2. **String literal containing a verb**
   ```sql
   SELECT id FROM logs WHERE status = 'needs update'
   ```
   Raw view already contains `update` as a whole word inside the literal → refused.

3. **Identifier containing a verb as a substring (allowed)**
   ```sql
   SELECT updated_by, created_at, inserted_at FROM audit.events
   ```
   Raw/canonical view contains `updated_by`, `created_at`, `inserted_at` — the
   forbidden verbs are not on word boundaries, so the query passes.

---

## Refusal behaviour

On a match the guard **audits first, then throws**. A block that leaves no trace
is not a block anyone can reason about later (doctrine C17, recursive
auditability).

`recordReadOnlyRefusal()` writes a `ReadOnlyRefusalRecord`:

- `requestId` — caller-supplied or generated; correlates error, log line and record
- `occurredAt`, `service`
- `matchedPattern` (upper-cased), `matchedText`, `matchIndex`, `matchedIn`
- `patternSource` — the regex source, so the audit is self-describing
- `sqlExcerpt` — redacted, bounded to 300 chars; `sqlLength`
- `sqlFingerprint` — FNV-1a, non-reversible, for grouping repeat attempts
- `actorUserId`, `purpose` — from `ReadOnlyGuardContext` when the caller supplies attribution

Records go to a bounded in-process **ring buffer** (100 entries, read with
`recentReadOnlyRefusals()`) and fan out to sinks registered via
`onReadOnlyRefusal()`. Durable emission to the spine/ledger is the sink's job —
the guard stays synchronous and dependency-light. A throwing sink is swallowed:
a sink failure can never turn a refusal into an allow.

A structured `[cloud.readonly.refused]` warning is logged (off under Vitest;
toggle with `setReadOnlyRefusalLogging()`).

The thrown error is:

```ts
cloudError("permission_denied", "policy", "bigquery", {
  providerMessage: "Only read queries may run through the Atlas BigQuery adapter",
  refusal: { requestId, matchedPattern, matchIndex, matchedIn, sqlFingerprint, actorUserId? },
})
```

Because the guard runs before everything else, a refusal produces **no** budget
spend, **no** governance decision and **no** outbound request.

---

## Attribution

```ts
assertReadOnly(sql, { requestId, actorUserId, purpose, service });
```

All fields are optional and the guard never blocks on missing attribution.
`bigQueryProvider.query()` forwards `q.attribution.actorUserId` and
`q.attribution.purpose` automatically.

---

## Test coverage

The guard's behaviour is pinned by suites in `src/modules/cloud/providers/`:

| Suite | Covers |
|---|---|
| `read-only-normalization.test.ts` | Whitespace, tabs/newlines, mixed casing, escaped quotes |
| `read-only-comments-whitespace.test.ts` | Line, block and tricky-spacing comment variants |
| `read-only-unicode.test.ts` | Unicode whitespace, zero-width chars, newline encodings |
| `read-only-unicode-forms.test.ts` | NFC / NFD / NFKC / NFKD equivalence |
| `read-only-bidi.test.ts` | RLM/LRM/PDF and directional overrides |
| `read-only-confusables.test.ts` | Homoglyphs; pins fullwidth-denied vs script-not-matched |
| `read-only-fuzz.test.ts`, `read-only-transform-fuzz.test.ts`, `read-only-unicode-fuzz.test.ts` | Randomised formatting/Unicode variants of forbidden and read statements |
| `read-only-bigquery-syntax.test.ts` | Allowlisted reads are valid BigQuery Standard SQL by construction |
| `read-only-audit.test.ts` | Request-id correlation, attribution, ring-buffer bounds |
| `read-only-performance.test.ts` | Per-call latency, overhead vs bare regex, linear scaling |

A CI gate (`.github/workflows/normalization-gate.yml`, `vitest.normalization.config.ts`)
runs the normalization family on every PR, and `scripts/assert-test-floor.mjs`
fails the build if the test count drops below `NORMALIZATION_TEST_FLOOR`.

### Changing the guard

1. Never weaken `FORBIDDEN` or remove a canonicalisation pass to make a caller's
   query pass — reword the query instead.
2. Any new pass must be *additive* (able only to reveal more verbs).
3. Add the equivalence class to the matching suite and raise the test floor.
4. Re-run `read-only-performance.test.ts`: the guard is on the hot path
   (~1–5µs per call today, ~5x a bare regex).

## Debug-safe inspector

`inspectReadOnly(sql)` (`read-only-inspect.ts`) reports what the guard would do
without executing anything: it returns the NFKC-folded view, the canonical view,
the matched verb with offset/line/column, which view caught it, the lexical
context (code, string, identifier, comment), every occurrence, and the transform
counts. `read-only-inspect.ts` owns `FORBIDDEN`, `INVISIBLE`, `UNICODE_SPACE`,
`COMMENTS`, `foldForGuard` and `canonicalForGuard`; `bigquery.server.ts` imports
them, so the inspector cannot drift from production.

Staff surface: **Cloud Console → Read-only guard inspector**, backed by the
`inspectReadOnlyQuery` server function (cloud-admin only, input capped at 20k
chars). It never resolves credentials, never enters governance or budget, and
never calls BigQuery.

Agreement with the guard is pinned in
`src/modules/cloud/providers/__tests__/read-only-inspect.test.ts`.

## Procedure: changing the FORBIDDEN patterns

`FORBIDDEN` lives in `read-only-inspect.ts` and is imported by both the guard
and the inspector. Changing it changes what Atlas will execute against a
warehouse, so treat every edit as a security change.

**1. Decide the direction.** Adding a verb tightens the guard and is low risk.
Loosening it — removing a verb, narrowing a boundary, adding an exception — is a
policy change: state in the PR which real query it unblocks and why that query
cannot be rewritten instead. Never relax a pattern to make a failing test pass.

**2. Edit only the shared source.** Change `FORBIDDEN` in
`read-only-inspect.ts`. Do not add a second copy in `bigquery.server.ts` or in
any test file; drift between the guard and the inspector is the failure mode the
shared module exists to prevent. Keep the `\b` word boundaries and the
case-insensitive flag, and keep the pattern free of capture groups the callers
do not expect.

**3. Regenerate the fuzz cases.** The fuzzers derive their corpus from the
pattern rather than hardcoding verbs, so a new verb is exercised automatically
once it is listed in the generator's verb source. Confirm this:

```bash
# each run reseeds; run a few times to widen coverage
bunx vitest run src/modules/cloud/providers/read-only-transform-fuzz.test.ts
bunx vitest run src/modules/cloud/providers/read-only-unicode-fuzz.test.ts
```

If a new verb does not appear in fuzz output, add it to the generator's verb
list in the same commit — an unfuzzed verb is only covered by its literal case.

**4. Rerun the suites, in this order.**

```bash
# fast lexical feedback
bunx vitest run src/modules/cloud/providers

# the CI gate exactly as it runs on PRs
bunx vitest run --config vitest.normalization.config.ts

# whole-module regression plus types
bunx vitest run src/modules/cloud
bunx tsgo --noEmit
```

**5. Reconcile the floor.** Adding equivalence classes raises the test count:
update `NORMALIZATION_TEST_FLOOR` in `.github/workflows/normalization-gate.yml`
to the new total. Lowering the floor is permitted but must be a deliberate,
reviewed edit with a reason in the PR body — it is the only way to delete a
class, and it is meant to be visible.

**6. Re-check the documented refusals and the docs.** Confirm the three
conservative refusals above still behave as written, refresh the Examples tables
if canonical output changed, and paste a before/after `inspectReadOnly` verdict
for one representative query into the PR.

**Ship gate:** all four commands green, floor updated, docs current, and — for
any loosening — an explicit note naming the query it unblocks.
