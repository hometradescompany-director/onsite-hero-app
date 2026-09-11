# Atlas consolidation — remaining slices (1 remainder, 4, 5, 6, 7, 8)

Head at planning time: `3498e6477240db0e88223119fcf7126ad37bf5c7`.

## Governing-definition recovery (blocking check)

Located and treated as governing:

- Consolidation record: `docs/integration/atlas-consolidation-2026-09-11.md` (slices 2, 3, 5-part, and rehearsal work).
- Completed-slice receipts: Diamond `RC-DIAMOND-001` / `RC-DIAMOND-002`, deferred-seed register, `src/library/boundary.ts`, `roadmap.md`.

NOT located anywhere in the repository or in the archived plans:

- the A/B/C/D/E subsystem-classification rubric,
- the 20-field extraction-readiness schema,
- the A–I report structure.

They exist only inside the earlier chat brief, not as stored definitions. Per the execution rules I will not invent replacements. Two options, your call:

- **(a)** You paste the three definitions; I use them verbatim.
- **(b)** I proceed and mark Slice 1 remainder, the 20-field maps and the A–I report as blocked with typed absence `cannot_locate_governing_definition`, completing slices 4, 5, 6, 7 and the non-schema parts of 8.

Everything below assumes (a) unless you choose (b).

## Slice order and deliverables

### Slice 1 remainder — subsystem classification + dependency map
New `src/modules/architecture/` (derived, not hand-listed): per-module record with classification, owner spine layer, dependency edges derived from imports, and typed absence where classification is unresolved. Read-only inspection route. Tests: every `src/modules/*` entry classified, no unresolved silently defaulted, dependency edges resolve to real modules.

### Slice 4 — HomeFlow canonical evidence projection
Extend the existing evidence-intake module into a canonical projection carrying: repository identity, GitHub remote, Lovable project/source, deployment embodiment, observed-vs-declared standing, historical failed searches preserved as history only, an explicit rule that a Lovable URL cannot satisfy a Git remote, and the standalone + embedded boundary. Before writing, re-observe the GitHub account through the connector; if a HomeFlow repository is now directly observed, current truth is the observation and the old "no adequate match" becomes a historical search record. Tests cover each of those eight facts.

### Slice 5 remainder — Saint Nick
Split recipient **disposition** (`accepted` / `deferred` / `rejected_with_reason` / `outstanding` / `not_applicable`) from **activation** (`pending` / `activated` / `failed` / `not_applicable`). `sealDistribution` fails closed when a development claims `accepted` without an acceptance-decision declaration and provenance. Preserve the `recovered_external_not_mounted` fixture status. Add an ingestion contract only if it needs no fabricated rows; otherwise record it as a typed absence.

### Slice 6 remainder — HolonCore invariants
Verify each invariant against current code and fix only the unresolved ones: derived-projection HolonCore, schema silence ≠ never-existed, no self-parenting root Hub, zero capability ≠ authority, every `*RelationRefs` resolves, observer subject separate from epistemic source, live boundary events observable, retrospective reconstruction never presented as native observation, historical reconstruction using `recordable` / `admissible_as_derived` / `emission_eligible` rather than governance `Accepted`, and post-migration simulation still explicitly deferred. Each invariant gets a test.

### Slice 7 — custody and Guardian
Custody provenance model for Git/Lovable: unknown tree resolves to `unknown`, never `diverged`; failed event persistence cannot advance a durable-success timestamp; a dry run cannot claim `already_present` without observation; truth-owner transfer is distinguished from simultaneous duplication. Guardian reviews gain reviewer identity, authority basis, timestamp, disposition, provenance reference and independence/conflict state; dissent is retained as evidence without becoming a permanent veto unless separately ratified; constituted-panel evidence is representable. No ownership change, no runtime authority.

### Slice 8 — platform assessment and final report
Hubs platform assessment (generic operations platform vs sector profile), 20-field extraction-readiness maps for Hubs, HomeFlow and Diamond, vendor-neutral self-hosting assessment separating ordinary backend runtime from AI inference compute, Lovable → Git → runtime custody flow, rollback/DR requirements, and the final A–I report with explicit no-claims.

## Validation gate (after every slice)

Focused tests → relevant regression suite (Holonarchy / Saint Nick / Software / Contracts / library) → `tsgo --noEmit`, with exact pass/fail/skip counts and files changed recorded in the continuation checkpoint at `docs/integration/atlas-consolidation-2026-09-11.md`. Green continues automatically; red stops that slice with the reason and continues only where later slices do not depend on it.

## Hard stops

No extraction (Hubs, CropZero, Media Forge included), no publish, no deploy, no GitHub mutation or sync, no schema migration, no permission or runtime-authority expansion, no promotion of deferred seeds, no A1-A1 reclassification. GitHub is read-only observation; repository absence is never inferred from a failed search.

## Final output

A `Slice | Completed | Files changed | Tests | Deferred items` table, marking Completed only where the deliverables actually exist in code or documents.
