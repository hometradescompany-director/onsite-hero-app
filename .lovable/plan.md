# Fruit Maturity, then the Scoring API

Two items, executed in this order. The first constrains the second: the API must not be able to hand back a confident-looking verdict for a structurally complete but experientially empty proposition.

## Queue item 1 — Fruit Maturity Principle (C18 amendment, candidate)

**The rule**: structural completion is not experiential maturity. Architecture is the vessel; evidence is the juice. A system may look complete long before it has accumulated enough interaction with reality to justify confidence.

What this adds, and what it deliberately does not:

- It does **not** change any existing gate, threshold, weighting, or confidence formula. Nothing is retuned to make the existing middleware score better than it currently does.
- It adds a **second, orthogonal reading** alongside the existing pipeline stage: how much reality has actually flowed through, expressed as a maturity band (`green`, `forming`, `ripening`, `seasoned`) derived only from counts already recorded — observations, predictions resolved (both directions), contradictions found, revisions, and elapsed review history.
- Structural completeness and maturity are reported side by side and never merged into one number. A proposition can be `mayEnterDoctrine: true` and still `maturity: "green"`, and the assessment says so plainly.

**Self-application**: the middleware is entered on its own scoreboard as a first-class framework (`epistemic-middleware`), alongside the existing `atlas` self-entry. It starts where it honestly stands: predictions made ~0, failure modes discovered 0, revisions 0, confidence at the floor, last reviewed today, audit clock running. It is not exempt for being foundational.

Files:

- `mem/doctrine/epistemic-middleware.md` — append a "Fruit Maturity Principle" section and a developmental-provenance line noting it as a C18 amendment held as candidate. Update `mem/index.md` Core with one line.
- `src/modules/epistemic-middleware/lib/maturity.ts` — new pure function `assessMaturity(record)` returning band, the evidence counts it was derived from, and a plain reason.
- `src/modules/epistemic-middleware/types.ts` — `MaturityBand`, `MaturityAssessment`, plus optional `revisions` and `failureModesDiscovered` fields on `PropositionRecord` (optional, so no existing caller changes behaviour).
- `src/modules/epistemic-middleware/lib/scoreboard.ts` — add the middleware self-entry the same way `atlas` is inserted when absent. No change to `rowConfidence`.
- `DOCTRINE.md` — record the principle and the self-entry as rule 8.
- Tests: maturity bands from counts; a fully-gated-but-green proposition still reads green; scoreboard contains both self-entries; existing 15 tests unchanged and passing.

## Queue item 2 — Scoring API

A single entry point that runs the whole middleware over one proposition and returns a scored doctrine candidate.

- `src/modules/epistemic-middleware/lib/score.ts` — `scoreDoctrineCandidate(record)`: composes `assessPipeline`, `triageProposition`, `assessMaturity` into one `DoctrineCandidateScore` with the pipeline assessment, triage disposition, maturity band, discounted appeals, confidence, and a `verdict` of `held` / `research` / `eligible_for_review`. `eligible_for_review` requires the pipeline gates **and** ratification **and** a maturity band above `green` — the fruit rule with teeth.
- `src/lib/epistemic-middleware.functions.ts` — `scoreProposition` server function (POST), Zod-validated input, calls the pure scorer. No storage, no events, no writes.
- `src/routes/api/public/v1/epistemic-score.ts` — optional external endpoint reusing the same scorer, gated by the existing Gateway token/capability check used by `/api/public/v1/*`, POST + OPTIONS, Zod-validated, returns the score object only.
- Exported from `src/modules/epistemic-middleware/index.ts`.
- Tests: verdict matrix (unratified, ratified-but-green, ratified-and-ripening), input rejection, and that an appeals-only proposition scores at the floor.

## Technical notes

Everything stays a pure evaluator: no schema, no migrations, no event emission, no persistence. The server function and public route are thin transports over the same pure functions, so the doctrine remains testable without the API and the API cannot drift from the doctrine.
