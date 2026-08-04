# Steward Indoctrination — Atlas Threshold Ritual

A badge-and-standing system that recognises users who have demonstrated steward-like conduct, culminating in an explicit oath ceremony. Inspired by Kipling's "If—" as the cultural anchor, not a conspiracy or cult — more like the old knighting tradition: earned, witnessed, and reversible.

## Decisions resolved

- **Who may be inducted:** any Atlas user (customer, apprentice, supplier, staff, etc.).
- **What it grants:** a public steward standing / badge; no new permissions or roles.
- **How the threshold is decided:** Atlas computes a readiness score from observed system events; owner/admin performs the actual induction.
- **The oath:** full text of "If—" presented in the induction UI, with an optional external link to a Michael Caine reading.

## Phase 1 — Doctrine & registry contract

Create `src/modules/steward-induction/` under the **Steward** pillar.

- `DOCTRINE.md` — what steward standing means, why it is not a role, how it can be revoked, and the evidence philosophy.
- `types.ts` — `StewardStanding`, `StewardThreshold`, `StewardObservation`, `StewardOathVersion`, `ReadinessScore`.
- `registry.ts` — register `steward_induction` in the Universal Registry Framework with event prefix `steward.induction.`.

## Phase 2 — Schema (one migration)

Add four tables in a single migration with GRANTs, RLS, and policies:

1. `steward_oath_versions` — versioned oath text, media link, active flag.
2. `steward_thresholds` — configurable weights and minimum score per standing transition.
3. `steward_observations` — per-user evidence rows derived from `system_events` (or inserted manually by admins).
4. `steward_standing` — the canonical standing row per user: `user_id`, `standing`, `score`, `inducted_at`, `inducted_by`, `oath_version_id`, `oath_acknowledged_at`, `revoked_at`, `revoked_by`, `reason`.

RLS: users read own standing; admins read all and manage standing; service_role writes observations derived from events.

## Phase 3 — Readiness evaluator (pure function)

`src/modules/steward-induction/lib/readiness.ts`

- Consumes a list of `StewardObservation` inputs.
- Returns a score and a recommendation: `candidate`, `ready`, `hold`.
- Weights are read from `steward_thresholds` but the evaluator itself is pure and testable.
- Emits no events; the caller decides whether to persist.

## Phase 4 — Server functions

`src/modules/steward-induction/lib/induction.functions.ts`

- `computeReadinessForUser(user_id)` — aggregates observations, runs evaluator.
- `suggestCandidates()` — returns users whose computed score crosses the configured threshold.
- `recordOathAcknowledgement(user_id, oath_version_id)` — persists the user's explicit acknowledgement.
- `grantStewardStanding(user_id, reason)` — owner/admin only; creates/updates `steward_standing` and emits `steward.induction.granted`.
- `revokeStewardStanding(user_id, reason)` — owner/admin only; emits `steward.induction.revoked`.
- `listStewardStandings()` — admin list.
- `getMyStewardStanding()` — current user's own standing.

All functions use `requireSupabaseAuth` and respect RLS.

## Phase 5 — Console UI

Add `src/routes/_app.more.steward-induction.tsx`.

- **Candidates tab:** computed readiness scores, evidence summary, one-click "Induct" for admins.
- **Induction ceremony:** display the active oath version (full "If—" text) and the optional Michael Caine reading link; require explicit acknowledgement before the admin can confirm induction.
- **Stewards tab:** living roster with standing, inducted date, inducted by, and revoke action.
- **Thresholds tab:** admin-configurable weights (event counts, tenure, peer nominations, constitution checks passed, etc.).

Use existing Mission Control glassmorphic components (`HtcCard`, `MetricCard`, `SectionHeader`, `LivePulse`).

## Phase 6 — Tests & events

- Unit tests for the readiness evaluator (empty evidence, mixed evidence, threshold crossing, revocation reset).
- RLS/policy smoke tests via server functions.
- Document emitted events: `steward.induction.candidate_suggested`, `steward.induction.oath_acknowledged`, `steward.induction.granted`, `steward.induction.revoked`.

## Out of scope for this slice

- Audio/video hosting (only an external link).
- New permissions or roles.
- Automatic promotion without human confirmation.
- Public / portal surface for steward standing.

## Success criteria

- An admin can open `/more/steward-induction`, see users ranked by readiness score, perform an oath-backed induction, and view the living steward roster.
- The system emits the correct events and never confers permissions through standing.
