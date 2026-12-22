# Reality Generator delivery — Atlas-side execution record (2026-12-07)

Canonical queue: issue #254. This document records what the Atlas repository
itself could implement, verify and harden in one session, and what is blocked
on another repository, host or hold. It is an observation, not a scheduler;
GitHub owns code-work state.

## Baseline verified against code

| Queue item | Verified standing in this repository |
|---|---|
| `atlas-component-directory` | Implemented in main (PR #282): Evidence & Drift Workbench, Readiness Board and Swarm Chromium capability are declared under their own owners with Site IDs; World Weaver and Diamond Lovable/repo bindings present (`federation.ts`, `federation-repository-declarations.ts`). 321 federation tests green. Hosted source/user path unverified, so the checklist box stays open. |
| `recover-browser-ci` | Verified. The Holons gate no longer relies on the Playwright/Ubuntu pin (PR #255 is obsolete); it uses Puppeteer's Chromium. Main run on `0eb4818`: 92 browser tests passed, 1 skipped, plus authority suites. |

## Implemented this session

1. `feat(delivery)` — `src/modules/software/delivery-checkpoint.ts`,
   `delivery-observation.ts`, route `/more/software/delivery`. Fail-closed parser
   for `production-delivery-checkpoint/v1`; observations require source, witness
   and time; a ticked box never promotes a task; staleness is typed; projection
   is deterministic (clock injected). Covers the Atlas-side half of
   `visible-production-queue`. It does **not** connect the scheduled runner or
   the Forge Logbook, so the parent item remains open.
2. `feat(federation)` — `component-receipts.ts`, admin-gated `listComponentReceipts`,
   route `/more/software/receipts`. Accepted gateway events are shown under a
   federation identity bound by exact `softwareId` only; unbound slugs are typed
   unbound; silence is `no_receipt_recorded`; duplicate source ids are flagged
   anomalous; event bodies are never projected. Covers the Atlas-side visibility
   of `atlas-handoff-roundtrip`. No component has yet been observed sending a
   live event, so the parent item remains open.
3. Corrected the stale World Weaver uncertainty note (sender PR #1 is merged).

## Blockers and holds (not worked around)

- `atlas-handoff-roundtrip`, `diamond-atlas-witness`, `homeflow-roundtrip`,
  `decision-consultation-bridge`: need a deployed sender, scoped runtime
  credentials stored in the secret store, and the actual accepted+duplicate
  receipt. No such credential or deployment is available to this session.
- `diamond-atlas-witness`: Atlas PR #246 is an open draft with its own
  pre-runtime gates (signer binding, tenant isolation, freshness/revocation,
  rollback checks). It is not merged here and was not re-implemented.
- `decision-consultation-bridge`: Atlas's existing retrieval is mission-scoped
  research claims (`answerFromResearch`) and the feng shui knowledge contract.
  A world-originated decision contract needs an architecture decision (new
  gateway contract vs. extending `atlas-knowledge/v1`) and the live handoff
  above. Deferred rather than invented.
- Items owned by `neural-forge-scape`, `Swarm-Home-Hub`, `media-forge`,
  Diamond repos, `homeflow`, `trade-hubs`, `property-hubs`, `skills-foundry`
  and `Hub-Tech-Codex` need their own checkouts, hosts or devices (Chromium
  execution host, iOS device/simulator, funded media provider).
- Explicit holds #234 and #237 are untouched.

## Next dependency-ordered queue

1. Deploy a reviewed preview of this branch; confirm the receipts view reads
   `system_events` under the admin's RLS.
2. Issue a scoped World Weaver gateway token (runtime secret store) and send one
   event twice; the receipts view should show one accepted receipt, and the
   replay should return `duplicate: true`.
3. Connect the scheduled runner to refresh the delivery observation, then wire
   the Forge Logbook projection (`visible-production-queue`).
4. Resolve PR #246's gates, then `diamond-atlas-witness`.
5. Decide the decision-consultation contract; implement with World Weaver.
6. Remaining product-repo items in the order given by #254's dependencies.
