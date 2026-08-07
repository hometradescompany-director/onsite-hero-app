# Atlas Governed Knowledge

The read side of research. Nothing here researches, scores or promotes; it
only *publishes* what human review has already released, in a versioned shape
a product can consume without seeing Atlas's internals.

## What it owns

The projection of reviewed research into `atlas-knowledge/v1`. It owns no
claims — those live in the research domain tables.

## What it knows

`knowledge_domains` (which domains exist, their contract version, whether they
are enabled) and the domain's own claim tables, read-only.

## What it emits

`knowledge.served` and `knowledge.refused` via the gateway audit path. It never
emits promotion events.

## Rules

1. **Only reviewed knowledge leaves.** `draft`, `under_review`, `rejected` and
   `retired` are never serialised. Disabled rows (`enabled = false`) are never
   serialised — that is the rollback mechanism, in place of deletion.
2. **Schools are never flattened.** Every item carries its tradition and
   school. No cross-school averaging, no "universal ruleset", no single score.
3. **Evidence type is load-bearing.** Traditional claim, modern design
   interpretation, empirical finding, calculation, hypothesis and unknown are
   distinct and stay distinct. Only `empirical_finding` may be presented as
   evidenced.
4. **Unavailability is stated.** A query with nothing reviewed returns an
   `unavailable` note, never a silent empty list.
5. **Privacy is structural.** Requests carry shape plus an opaque
   `subject_ref`. Address, photograph, owner and property identifiers are
   refused at the contract boundary, not stripped quietly.
6. **Feedback never promotes.** Outcomes returned by a consumer land in
   `fengshui_claim_observations` with `promoted = false`. Only a human review
   changes a claim's review state or confidence.
