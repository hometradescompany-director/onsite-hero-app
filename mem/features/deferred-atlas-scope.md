---
name: Deferred Atlas Scope
description: Current milestone boundary for Atlas — lightweight orchestration only, separate from Home Flow, with named deferred work.
type: constraint
---

Recorded 2026-08-07.

## In-scope for this milestone

Atlas acts as a lightweight orchestration layer responsible for:

- Identity
- Navigation
- Permissions
- Events
- Evidence
- Interoperability

These are exposed as services that Home Flow can call into through documented interfaces. Atlas does not implement the CRM itself and does not consume Home Flow internals.

## Out-of-scope / deferred

The following are recorded for future work but are not to be built during the current milestone:

- Saint Nick Protocol implementation beyond the existing pure module
- Proposition scoring expansion (new endpoints, consoles, outcome workflows)
- Oncology hub(s) — treated as a care-pathway projection, not a new hub
- Marine biology / conservation hub — treated as a branch of Ecology
- Other societal / industry hubs (warehouse, manufacturing, education, etc.)
- Diamond — governed security-validation / penetration-testing environment (seed only, separate security product)
- Atlas Skill Garden — crystallisation of recurring proven procedures into versioned, testable, reversible Skills (seed only)
- Broad doctrine expansion or new constitutional candidates

## Repository boundary

Atlas and Home Flow remain separate repositories. They are not merged. Atlas provides callable services; Home Flow consumes them.

## Later evidence (append-only; this document's 2026-08-07 state stands unedited)

- 2026-08-26: Diamond is observed as an implemented module in source. Recorded, with evidence, in
  [Pre-Test Checkpoint — Before Expedition Control Generalisation](mem://changes/CHECKPOINT-2026-08-26-PRE-EXPEDITION-CONTROL).
  The date Diamond left deferred status is `unobserved · not_locatable`; nothing above is retroactively corrected.
