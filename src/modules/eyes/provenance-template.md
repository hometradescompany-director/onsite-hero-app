# Eyes provenance entry template

Reusable shape for every entry under `## Developmental provenance` in
`src/modules/eyes/DOCTRINE.md`. Companion to
`mem/protocols/provenance-entry-template.md` — this is its Eyes-specific
narrowing, because Eyes entries must keep evidence and interpretation
separable. Do not open a parallel changelog.

## The block

```md
### <YYYY-MM-DD> — <short entry name>

- **Established:** <what is verifiable — observed artefacts, commits, screenshots,
  timestamps. Facts only, no reading of them.>
- **User-reported:** <first-hand report that is not independently verifiable —
  omit this line only when there is none.>
- **Not established:** <every causal or explanatory link the entry does NOT
  claim. Required. Name the tempting causation and refuse it.>
- **Status:** <standing of the entry — e.g. "Contextual developmental
  provenance only. Not architecture doctrine, not a feature requirement.">
```

## Rules

- Terse and factual. One block, no narration, no progress reporting.
- **Established** and **User-reported** never mix. If it cannot be checked by a
  third party from artefacts in the repo, it is user-reported.
- **Not established** is mandatory. An entry without it reads as an implicit
  causal claim.
- Never assert causation the evidence does not carry. Words like *caused*,
  *proves*, *because of*, *as a result of*, *therefore* may appear only inside
  the **Not established** line, where they are being denied.
- Interpretation is labelled as interpretation — "coincidence", "contextual
  resonance", "parallel" — never presented as a finding.
- Missing evidence is declared, not inferred: `unobserved · not_locatable ·
  never_existed · superseded · provenance_lost · unknown`.

`bun run test:eyes-provenance` enforces the block shape and the causation rule
against the live doctrine file.
