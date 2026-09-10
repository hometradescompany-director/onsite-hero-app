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

### 2026-08-26 — CropZero implemented as a bounded, extractable subsystem

- **Change:** CropZero (Semantic Reframing Protocol + Reference Engine) exists at `src/cropzero/` with protocol, core, render, adapters, conformance and benchmark layers, plus a consumer console at `/more/cropzero`.
- **Replaces:** nothing (new). It does not extend, absorb or duplicate any Atlas registry.
- **Why:** CropZero is intended to become a standalone, platform-neutral media technology. Atlas is the development factory, not the owner of its runtime.
- **Evidence:** 55 tests including `portability.test.ts`, which fails the build if core code names the host system, imports a framework, touches the DOM or performs network access. Benchmark harness measures protected-content clip rate against conventional baselines.
- **Status:** candidate
- **Consequence:** Extraction is a directory move plus a dependency-free `package.json`. Atlas must never make CropZero depend on registries, doctrine or the event spine; the console at `/more/cropzero` is a consumer only and is deletable without affecting CropZero.
- **Reversal:** delete the route; the package stands alone.

### 2026-09-10 — Diamond is no longer a single deferred seed

- **Change:** Diamond's state is split into `seed.diamond-bounded-interface`
  (established; bounded defensive implementation under `src/modules/diamond/`,
  ceiling `simulated_exploit`) and `seed.diamond-runtime-expansion` (deferred,
  `no_runtime`). The 2026-08-07 boundary above stands unedited.
- **Guard:** deferred-seed hard stops are now derived only from records whose
  present standing is `deferred`, so a historical deferral no longer blocks the
  established bounded interface.
- **Declared future:** a standalone project "Diamond Security Suite" is recorded
  as `declared_planned` in the federation registry. Nothing is created or moved.
- **Evidence:** `docs/integration/diamond-state-reconciliation-2026-09-10.md`,
  `src/modules/holonarchy/seeds/register.ts`,
  `src/modules/holonarchy/rehearsal/hard-stops.ts`.
