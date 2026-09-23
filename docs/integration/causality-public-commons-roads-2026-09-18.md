# Causality Public Commons Roads — Integration Receipt

**Recorded:** 2026-09-18  
**Standing:** implementation proposal on branch `integration/causality-public-commons-roads`  
**Public research surface:** https://causal-trajectory.lovable.app

## Purpose

Wire bounded Atlas domains toward the existing public Causality research commons without granting any module publication authority or creating a second truth store.

The public Causality project already defines `causality.research.v1` contribution packets and names a future `ContributionAdapter/v1`. This pass mirrors that packet shape inside Atlas and gives four existing domains pure export projections:

- Council/v0
- Diamond
- Steward Research ("Science")
- Software Hub

## Ownership and authority

Causality remains an independently published public research surface. Atlas does not absorb its domain truth.

This pass creates no network client, webhook, database table, scheduler, credential, public route, or automatic publisher.

Every generated envelope is structurally:

- `mode: "export_only"`
- `autoPublish: false`
- `humanReviewRequired: true`

The contribution packet is therefore an inspectable proposal artifact only.

## Domain roads

### Council/v0

Council may convert an already-recorded advisory session into a contribution packet. Spoken seat turns and their adapter evidence are preserved as packet evidence.

Council still has no authority to mutate Atlas or external systems.

### Diamond

Diamond may project an existing finding into a failure-case packet. The adapter operates on the finding record only. It does not run probes, expose credentials, or widen target scope.

Finding standing maps conservatively to the Causality epistemic vocabulary.

### Steward Research / Science

A research claim may be rendered into a falsifiable contribution packet while preserving mission identity, claim version, epistemic class, dimensions, confidence, and supersession.

Export is not promotion. Existing research review gates remain unchanged.

### Software Hub

An existing causal EvidenceBundle may be rendered into a public research packet while preserving missing evidence and qualitative causal standing.

Temporal precedence, resemblance, and correlation remain explicitly weaker than attribution.

## Deliberately absent

This pass does **not** implement:

- automatic submission to the public site;
- a backend `ContributionAdapter/v1`;
- Council or Guardian publication authority;
- auto-publication by Diamond, Science, Software, or any agent;
- a new registry or event stream;
- a second provenance store;
- a Science module duplicate of Steward Research.

A future transport may consume these envelopes only after an explicit authority decision and must preserve the current packet shape and provenance.

## Path

```
Atlas domain record
  -> pure domain projection
  -> ContributionAdapter/v1 envelope
  -> human review
  -> export / future authorised transport
  -> Causality public research commons
```

**Invariant:** authority to prepare a contribution is not authority to publish it.
