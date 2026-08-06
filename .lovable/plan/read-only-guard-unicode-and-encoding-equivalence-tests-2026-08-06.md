# Read-only guard: Unicode and encoding equivalence tests

Extend the BigQuery read-only guard's test coverage so that write statements are still refused when the SQL text arrives with unusual whitespace, invisible characters, or different newline encodings — and so the guard's known limits are written down rather than assumed.

## What gets added

A new test file, `src/modules/cloud/providers/read-only-unicode.test.ts`, exercising `assertReadOnly` with three families of encoding variation:

1. **Unicode whitespace separators** — non-breaking space (U+00A0), en/em space (U+2002/U+2003), ideographic space (U+3000), line separator (U+2028), paragraph separator (U+2029), NEXT LINE (U+0085), vertical tab and form feed used between tokens (`DELETE\u00A0FROM ...`, `INSERT\u3000INTO ...`).
2. **Zero-width and invisible characters** — ZWSP (U+200B), ZWNJ/ZWJ (U+200C/U+200D), word joiner (U+2060), BOM (U+FEFF), plus bidi marks, placed around the forbidden verb, at the start of the statement, and interleaved with leading whitespace.
3. **Newline encodings** — LF, CRLF, CR-only, and mixed line endings across multi-line statements, including statements where the forbidden verb sits on its own line or after a trailing-CR comment.

Each case asserts the same contract already used by the sibling suites: the call throws, the error is a `permission_denied` policy refusal for the `bigquery` service, and the failure happens before any governance, budget, or fetch work.

The suite also asserts the complement: safe read queries carrying the same exotic whitespace and newline encodings still pass the guard, so the tests prove refusal is caused by the verb and not by the encoding noise.

## Documented boundary (pinned, not changed)

The guard is a lexical ASCII word-boundary match. A verb split by an invisible character (`DEL\u200BETE`) is not matched, because the fragments are not the keyword — and BigQuery itself would reject that text as a syntax error rather than executing a delete. The suite pins this behaviour explicitly as a documented limit with a comment explaining why it is safe, in the same style as the existing escape-sequence boundary pin. The production guard is not modified and none of the three documented conservative refusals are weakened.

## Technical notes

- Test-only change plus one counter update; no production source is touched.
- The file joins the normalization CI gate: added to `vitest.normalization.config.ts`'s include list, and `NORMALIZATION_TEST_FLOOR` in `.github/workflows/normalization-gate.yml` is raised from 133 to the new total once the suite is written.
- Verification: `bun run test:normalization` plus the full cloud provider suite, both expected green.
