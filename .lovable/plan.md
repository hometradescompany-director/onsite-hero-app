# Randomised variation fuzz for the read-only guard

## What this adds

The guard already has two suites: a property fuzz that generates fresh write
statements and pure reads, and a normalisation suite that applies a fixed matrix
of formatting rewrites. Neither one randomly *composes* formatting noise around a
fixed set of forbidden statements.

This adds a third suite that takes a small corpus of canonical forbidden
statements and, for thousands of seeded random iterations, wraps each one in a
randomly composed stack of whitespace, casing, comment and quote-escaping
variations — then asserts the refusal never wavers.

The production guard is not touched. The three documented conservative refusals
stay exactly as they are.

## The invariant being tested

For every canonical forbidden statement `S` and every generated variation `V(S)`:

- the guard refuses,
- the refusal is the same taxonomy every time (`permission_denied` at the
  `policy` stage),
- the verdict is stable when the identical string is re-checked,
- refusal still costs nothing — no governance call, no budget resolution, no
  credential mint, no fetch (sampled on a bounded subset, as the existing
  network property does).

A single disagreement fails loudly with the seed, iteration, canonical
statement, the transform stack that was applied, and the exact SQL, so any
failure is reproducible from the printed seed alone.

## Variation generators

Composed in random order, 1–4 deep per iteration:

```text
whitespace   spaces -> tabs / newlines / CRLF / blank lines, random padding,
             random indentation, run expansion and collapse
casing       per-token random case, alternating case, verb-only case flips,
             keyword case independent of identifier case
comments     random -- line, # line, and /* block */ comments inserted at
             statement boundaries, before and after the verb, and trailing
quotes       single-quoted, double-quoted and triple-quoted string literals
             around or beside the verb, with escaped quotes (\' \" ''),
             backslash escapes and raw (r'...') literals
```

Composition is the point: a run mixes, say, alternating case + a block comment +
an escaped-quote literal + tab indentation in one statement.

## Corpus of canonical forbidden statements

Ten statements, one per write verb already mirrored in the fuzz oracle (DROP,
DELETE, TRUNCATE, ALTER, CREATE, INSERT, UPDATE, MERGE, GRANT, REVOKE), each
generated across the placements the guard must catch: bare verb, inside a line
comment, inside a block comment, inside a string literal, inside an identifier,
and stacked after a `SELECT 1;`.

Round-robin over verb x placement guarantees every combination appears in every
run; per-combination counts print in failure diagnostics.

## Guard against a hollow test

Two safeguards, because a variation fuzz can silently degenerate:

1. An independent oracle re-checks each generated variation still contains a
   contiguous write verb. If a transform ever destroys the token (for example a
   comment swallowing the rest of the line), the case is regenerated rather than
   counted as a pass — otherwise the suite would "prove" refusal on strings that
   contain nothing to refuse.
2. Negative controls: the same transform stacks applied to pure reads must still
   be accepted, so the suite cannot pass by the guard simply refusing everything.

## Technical details

- New file: `src/modules/cloud/providers/read-only-variation-fuzz.test.ts`.
- Reuses the established suite conventions: mulberry32 PRNG seeded from a
  committed constant, per-property derived streams, `READ_ONLY_FUZZ_SEED` and
  `READ_ONLY_FUZZ_CASES` env overrides, and the same mocks for
  `enforcement.server`, `auth.server` and global `fetch`.
- Default 1,500 cases for the pure-verdict properties, 150 for the bounded
  network-prevention property, to keep the suite fast in CI.
- No change to `bigquery.server.ts` or any other production file.

## Verification

Run the cloud provider suites and report the full pass count, plus one
reproducibility check with an overridden seed to show failures would be
replayable.
