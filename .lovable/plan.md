# BigQuery-specific normalization equivalence tests

The existing normalization suite proves whitespace, casing and layout never move a
statement across the read-only policy boundary. It does not yet cover the syntax
that is distinctly BigQuery: backtick-quoted names, the full range of `WITH`
clause shapes, and multiline / triple-quoted / raw string literals.

This adds a new suite covering exactly those three families. The production guard
is not touched, and the three documented conservative refusals stay as they are.

## Invariant

For each equivalence class, every member is a formatting or quoting variation of
one canonical statement, and every member must receive the same verdict as the
canonical form — with the deny path also asserting the `permission_denied` /
`policy` taxonomy. A disagreement fails with the class name, the canonical SQL and
the exact variant, so any failure is reproducible from the message alone.

## Family 1 — backtick quoting

Same table reference expressed the ways BigQuery accepts, all of which must stay
readable:

```text
`project.dataset.table`      fully qualified in one backtick span
`project`.`dataset`.`table`  per-part backticks
project.dataset.table        unquoted
`dataset.table`              project-relative
```

Plus backtick spans that must not change a verdict:
- reserved-word column names quoted with backticks (`` `select` ``, `` `from` ``,
  `` `order` ``)
- dataset or column names containing hyphens and digits that require backticks
- backticked identifiers whose text merely *contains* a verb substring
  (`` `updated_by` ``, `` `inserted_at` ``) — still accepted
- a bare write verb inside backticks (`` `update` ``) — still refused fail-closed,
  matching the guard's documented conservative contract

Backtick spans are also run through the existing whitespace and casing transforms
so quoting and layout are proven independent.

## Family 2 — WITH clause shapes

One canonical CTE read, expressed across the shapes BigQuery allows, all accepted:

- single CTE, chained CTEs, nested CTE bodies
- CTE list with and without trailing whitespace between definitions
- `WITH` split across lines, with the body parenthesis on its own line
- CTE names quoted with backticks
- CTE feeding a set operation, a join, and a window function
- `WITH` followed by `SELECT *` and by an explicit column list

And the refusal side, all denied:
- a write statement following a CTE (`WITH x AS (...) INSERT ...`)
- a write inside a CTE body
- a CTE read followed by a stacked write statement
- `WITH` re-cased and reflowed around each of the above

## Family 3 — multiline and exotic string literals

Literals are the guard's fail-closed frontier, so each class asserts the verdict
is stable rather than assuming a direction:

- triple-quoted `"""..."""` and `'''...'''` literals spanning several physical
  lines, with embedded newlines, tabs and CRLF
- raw literals (`r'...'`, `R"""..."""`) and bytes literals (`b'...'`)
- literals containing backslash escapes, doubled quotes, and a quote immediately
  before a verb
- multiline literals whose content includes a write verb — refused, and the
  refusal must survive reflowing the literal's interior
- multiline literals containing only innocent prose — verdict must match the
  canonical single-line form of the same read

A negative control accompanies each family: an equivalent statement with a real
write verb outside any quoted span must still be refused, so acceptance can never
be explained by a transform accidentally hiding tokens.

## Technical details

- New file: `src/modules/cloud/providers/read-only-bigquery-syntax.test.ts`.
- Reuses the conventions already established in `read-only-normalization.test.ts`:
  the same `enforcement.server` / `auth.server` mocks, the `verdict()` helper with
  taxonomy assertions, `assertClass()` for equivalence reporting, and the
  `syntaxPreserving` / `lexicalOnly` transform split. Shared helpers are imported
  from a small local module rather than duplicated, if that can be done without
  altering the existing file's behaviour; otherwise they are re-declared locally
  and the duplication is noted in the header comment.
- Every accepted variant is valid BigQuery Standard SQL by construction — no
  transform is applied to a read that would make it unparseable.
- One adapter-level case per family confirms a refused variant short-circuits
  before governance, credential mint, fetch and spend.
- No production file changes.

## Verification

Run the cloud provider test suites and report the full output and pass count.
