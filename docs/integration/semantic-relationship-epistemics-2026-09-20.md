# Semantic Relationship Epistemics — Integration Receipt

**Date:** 2026-09-20  
**Standing:** additive relationship-semantic contract  
**Authority:** code + doctrine only; no schema migration, no new registry, no new event stream

## Trigger

A topology/provenance discussion exposed a missing distinction in the machine-readable relationship layer: a relationship can be meaningful without being causal.

Human understanding routinely preserves resemblance, resonance, symbolic association, reflection, emotional salience and analogy. Those edges matter to interpretation and continuity, but they must not be silently upgraded into evidence or causality.

## Existing architecture recovered before implementation

- `entity_relationships` is already the canonical polymorphic relationship substrate.
- Relationship rows already carry `metadata`, author identity and event-triggered history.
- Recursive Auditability already separates observation, inference, expectation and absence.
- Holonarchy already enforces relationship invariants such as proximity not implying equivalence and lineage not implying identity.
- The candidate ladder already uses evidence-gated progression rather than enthusiasm-gated promotion.

Therefore no new table, registry or parallel graph was justified.

## Implemented shape

`src/modules/relationships/semantics.ts` adds a controlled meaning-bearing vocabulary:

- resonance: `resembles`, `echoes`, `reminds_of`, `contrasts_with`, `symbolically_associated_with`
- interpretation: `triggered_reflection_on`, `felt_significant_to`
- hypothesis: `hypothesizes_causal_link`
- evidence: `evidence_for`, `evidence_against`
- causal: `causes`

The epistemic ladder is:

`association → interpretation → hypothesis → evidence → causality`

Promotion is rung-by-rung and requires increasingly strong shape:

- association: provenance;
- interpretation: provenance + explicit interpretation;
- hypothesis: provenance + falsifiable hypothesis;
- evidence: provenance + evidence references;
- causality: provenance + evidence references + explicit causal basis.

This ladder does not prove claims. It prevents software from confusing meaningfulness with causal certainty.

## System Architect gate

### What does it own?

No new truth domain. The relationship engine continues to own graph edges; source systems continue to own their underlying facts.

### What does it know?

Only the declared semantic relation, epistemic standing, provenance references, optional interpretation/hypothesis, evidence references and causal basis attached to an existing relationship edge.

### What events does it emit?

None directly. Writes still go through `linkEntities()`, whose existing database trigger emits relationship events.

### What relationships does it maintain?

No new primitive. It constrains a subset of existing `entity_relationships` relation names and metadata.

## Invariants added

- Resonance does not imply evidence.
- Meaning does not imply causality.
- Causal standing cannot be reached by skipping the interpretive/evidentiary path.
- Earlier standing remains historical provenance; later promotion does not rewrite it.

## Example interpretation

A later media scene may legitimately be recorded as `echoes` or `triggered_reflection_on` an earlier personally salient investigation. That is durable topology about meaning formation. It is not evidence that the two external events are causally connected.

## Reversal condition

If the semantic vocabulary proves too rigid for real graph usage, relation names may remain open while the standing ladder survives as metadata validation. The no-parallel-graph and no-meaning-to-causality-collapse invariants remain load-bearing.
