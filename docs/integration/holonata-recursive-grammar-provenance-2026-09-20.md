# Holoñata recursive grammar provenance checkpoint

Date: 2026-09-20  
Standing: observed candidate implementation  
Source owner: `hometradescompany-director/skills-foundry`

## Scope

This record preserves an Atlas-side observation of Holoñata development. It does not transfer compression logic, benchmark truth, runtime authority, or source ownership into Atlas.

## Observed lineage

The Skills Foundry repository contains an existing semantic reconstruction line whose design document defines the recursive ladder:

`instance -> pattern -> family -> relationship -> transformation -> grammar -> generative rule`

Observed implementation evidence on 2026-09-20:

1. Skills Foundry PR #64, **Holoñata v0.3: corpus compression shootout**, compares repeated snapshots, structural diffs and Holoñata semantic deltas with cold/amortized byte accounting and fidelity gates.
2. Skills Foundry PR #65, **Holoñata v0.4: bounded recursive semantic grammar**, implements the first executable grammar/generative-rule rung on top of #64.
3. PR #65 introduces deterministic repeated-subtree rule extraction, recursive references, exact reconstruction, and hard limits on depth, nodes, rule expansion and output bytes.
4. PR #65 also includes a benchmark gate that only permits a bounded specimen-level compression claim when reconstruction is exact, the fidelity contract passes, and the complete serialized grammar is smaller than the canonical source representation.

## Architecture boundary

**Product owner:** Skills Foundry / Holoñata.

**Atlas knows:** repository identity, observed pull-request lineage, evidence standing, and the relationship between the v0.3 measurement rung and v0.4 grammar rung.

**Atlas does not own:** compression rules, benchmark corpora, reconstruction implementation, model-specific token economics, or any Holoñata runtime truth.

**Events emitted here:** none. This is documentation/provenance only.

**Relationships preserved:**

- Skills Foundry PR #64 -> parent measurement rung of -> PR #65;
- Broken Arrow semantic reconstruction supplement -> design predecessor of -> PRs #64/#65;
- PR #65 -> candidate implementation evidence for -> recursive grammar rung;
- authored tests -> evidence of intended verification surface, not proof that CI passed.

## Validation standing

At observation time:

- PR #65 exists and is open;
- its implementation contains focused Bun tests;
- GitHub reported the PR as not mergeable in the observed response;
- no workflow runs were attached to head commit `9abc348146ecb4491211a03336faa169ebd553b1` in the connector result.

Therefore:

- implementation evidence: **observed**;
- authored test coverage: **observed**;
- passing CI: **not observed**;
- merge to governing branch: **not observed**;
- general compression superiority: **not claimed**.

A later green workflow, merge, benchmark result, or failure should be appended as a new event rather than rewriting this checkpoint.

## Typed absences / unresolved evidence

- current CI result: no workflow run observed;
- independent implementation reconstruction: not yet evidenced;
- gzip/zstd comparison: not yet evidenced;
- tokenizer-specific token comparison: not yet evidenced;
- CPU/latency/peak-memory economics: not yet evidenced;
- real heterogeneous production-corpus superiority: not yet evidenced.

These absences are experiment gates, not negative proof.

## Developmental provenance

### 2026-09-20 — Recursive grammar rung implemented as a bounded candidate

- **Change:** the documented Holoñata recursive compression ladder now has an observed executable candidate for the grammar/generative-rule rung.
- **Replaces:** no historical record. Earlier documents correctly described this rung as a candidate design rather than implemented code.
- **Why:** the v0.3 shootout created a falsifiable measurement surface; the next legitimate step was to test whether repeated semantic structure can be factored recursively without sacrificing exact reconstruction or safety.
- **Evidence:** Skills Foundry PRs #64 and #65 plus the Broken Arrow semantic reconstruction supplement.
- **Status:** candidate / unmerged.
- **Consequence:** future Atlas projections may describe recursive semantic grammar as implemented candidate work in Skills Foundry, while preserving its unmerged and not-yet-CI-verified standing.

## Topology consequence

No new Atlas registry, spine layer, runtime transport, capability, federation authority, or truth ownership is created by this observation.
