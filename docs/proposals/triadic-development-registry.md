# Triadic Development Registry (candidate design)

Status: **experimental proposal only**. No constitutional ratification, identity promotion, autonomy grant, or deployment is implied.

## Purpose

Explore three hypotheses concurrently without cloning the Atlas production kernel or creating three independent authorities:

1. **Infrastructure**: Atlas as shared services for identity, events, transformations, evidence, outcomes and bounded agent development.
2. **Evolving system**: Atlas as a candidate persistent adaptive system, subject to empirical demonstration rather than assumed intelligence.
3. **Twin stewardship**: Atlas and Alice as separately attributable developmental actors with distinct continuity and bounded, non-sovereign roles.

These are hypotheses, not mutually exclusive conclusions. Preserve the possibility of additional roots. A1-A1 is an environment, not an identity; Alice and Arthur are not automatically assigned to any root.

## Registry contract (proposed)

Each node records: immutable node ID; root ID; parent ID; canonical integer path; schema version; hypothesis; owner/authorisation reference; authority envelope; budget; experiment definition; evaluation criteria; event/evidence references; outcome and promotion status. The root node is `0`; the three initial paths are `1`, `2`, `3`. Child paths use *sequences of positive integer segments*, e.g. `[1,11]`, not decimal numbers or concatenated digits. Canonical encoding must be unambiguous and versioned. Allocate siblings transactionally and enforce uniqueness per parent. IDs remain stable when descriptions or hypotheses change.

Separate **lineage determinism** (stable IDs, versioned assignment, replay manifests, content hashes, reproducible inputs) from **model output nondeterminism**. A replay must preserve model/version, prompts, tools, tool outputs, timestamps, sampling settings and evidence references where authorised; do not promise identical LLM responses.

## Authority and custody boundaries

- Existing Atlas kernel, production authority and constitutional process remain unchanged.
- No experiment can grant itself permissions, promote its own doctrine, or modify production main.
- Witness observations are evidence, never authority. Diamond executes only within an existing explicit authorisation envelope.
- Sharing validated findings does not merge identities, personal data, proprietary material, licences, or credentials. **Contribute the learning. Retain the livelihood.**
- Historical source custody requires explicit authorisation; provenance links are not causal proof.
- No autonomous spawning, continuous compute or paid cloud resources by default. Start with offline deterministic fixtures and budget caps.

## Experimental workflow

1. Register hypothesis and evaluation criteria before execution.
2. Assign deterministic child lineage and bounded permissions.
3. Run matched experiments with controlled input evidence; log model/tool versions and resource use.
4. Capture independent observations and uncertainty registers.
5. Compare reproducible metrics, failure modes, persistence across sessions and attribution of learned policies.
6. Propose a promotion receipt; require human/constitutional approval before any production standing.
7. Reconcile portable, properly licensed learnings across roots without copying private state or authority.

## Acceptance gates for a future implementation PR

- Schema and allocation tests: unique sibling segments, concurrent allocation, stable parent links, no path ambiguity, no cycle, migration/version handling.
- Isolation tests: denied cross-root reads/writes, no credential inheritance, no implicit identity merging, no self-promotion.
- Replay tests: identical canonical lineage/manifest hashes for identical fixtures; explicitly record non-deterministic model output.
- Budget and Guardian tests: denied unauthorised actions, rate-limit handling, bounded retries and resource ceilings.
- Evidence tests: signed or attributable receipts, source hashes, uncertainty, conflict and supersession semantics.
- Comparative evaluations: matched tasks over multiple sessions, blinded scoring where practical, explicit null hypothesis that differences are orchestration/prompt effects.
- Certification must distinguish implemented, tested, integrated, deployed and authorised.

## Sequencing

**T0:** review this proposal and map to existing Atlas contracts, without rewriting them. **T1:** typed registry and pure allocation functions. **T2:** offline fixtures and isolation tests. **T3:** opt-in bounded Diamond/Witness integration. **T4:** longitudinal evaluations. Every stage is a separate reviewable PR; no automatic merge.

### Philosophical provenance

The Daoist one-two-three-many formulation and the *Sancai* (Three Powers) provide metaphors for differentiation. They are not mathematical proof of optimal branching factor or evidence of consciousness.
