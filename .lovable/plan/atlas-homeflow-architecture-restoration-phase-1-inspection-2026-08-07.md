# Atlas–HomeFlow Architecture Restoration — Phase 1 Inspection

No files were moved, renamed, merged or deleted. This is inspection and proposal only.

## A. Repository reality

Two **separate Lovable projects**, each with its own TanStack Start app, its own Cloud backend and its own migrations.

- **Atlas** (this project) — large: 45 modules under `src/modules`, ~70 routes under `src/routes`, an Atlas substrate at `src/atlas/`, a public gateway at `src/routes/api/public/v1/*`, doctrine in `mem/`.
- **Home Flow AI** (`Home Flow AI`, separate repo) — small and focused: `src/routes/{index,about,how-it-works,start,login,admin}.tsx`, `_authenticated/{route,home.index,home.$propertyId}.tsx`, `src/components/twin/*`, `src/lib/{homeflow,heartbeat4,heartbeat4-bridge,maps,twin-model,twin-render,photo-anchor,privacy-mask,hero-views,material-tint}`, one `api/render.ts`.

Contradiction to report up front: **they cannot be reorganised into one tree.** Cross-project tooling is read-only one-way (Atlas can read Home Flow, not write it). Any "target structure" is therefore a *contract-level* reorganisation plus per-repo internal moves, not a filesystem merge. That matches the standing scope memory (Atlas = orchestration services; repos stay separate).

## B. Where each capability actually lives


| Capability                                      | Atlas                                                                                        | Home Flow                                                                                                                      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Identity                                        | `src/features/auth`, `src/integrations/supabase/*`, `src/modules/permissions`                | own Supabase auth, `_authenticated/route.tsx`, `user_roles`                                                                    |
| Permissions                                     | `src/modules/permissions` (+ gateway capabilities `src/modules/gateway/lib/capability.ts`)   | `user_roles` + RLS only                                                                                                        |
| Events                                          | `system_events` spine, `src/modules/steward/lib/admin-emit`, `src/modules/intelligence`      | `property_events` (append-only) via `heartbeat4-bridge.server.ts`                                                              |
| Evidence / provenance                           | `src/modules/registry/lib/provenance.functions.ts`, research sources                         | `provenance`/`confidence`/`stewardship_boundary` envelope on every row (`heartbeat4.ts`), `property_evidence` + storage bucket |
| Research intake                                 | `src/modules/steward-research/lib/{sources,claims,missions}.functions.ts`                    | none                                                                                                                           |
| Incubation                                      | `src/modules/incubation`, `src/atlas/candidate-ladder.ts`                                    | none                                                                                                                           |
| Heartbeat                                       | `src/modules/auditability/lib/heartbeat.ts` (five-rung ladder)                               | `heartbeat4.ts` — **same word, different meaning**: it is a provenance/envelope convention, not a liveness ladder              |
| Confidence                                      | `ConfidenceDimensions` (4 dims) + `src/modules/epistemic-middleware`                         | flat `CONFIDENCE` scale 0.35/0.6/0.85/1                                                                                        |
| Repeatability / challenge                       | `steward-research/lib/{counter-model,verification}.ts`, `epistemic-middleware/lib/replay.ts` | none                                                                                                                           |
| Knowledge promotion                             | `steward-research/lib/promotion.functions.ts` (human review, doctrine promotion prohibited)  | none                                                                                                                           |
| Spatial model                                   | none                                                                                         | `twin-model.ts`, `twin_elements`, `iso-canvas.tsx`, `photo-anchor.ts`                                                          |
| Rooms / photos / observations / recommendations | observations only as gateway events                                                          | photos = `property_evidence`; **rooms and recommendations do not exist yet**                                                   |
| UI modules                                      | Atlas consoles (`/more/*`, `/atlas/*`)                                                       | marketing pages + `home.$propertyId` twin console                                                                              |
| APIs / schemas / shared types                   | `api/public/v1/{capabilities,context,events,observations,proposals,epistemic-*}`             | `api/render.ts`; types duplicated locally in `heartbeat4.ts`                                                                   |


## C. Duplication, conflict, gaps, wrong ownership

1. **Naming collision — "heartbeat".** Atlas heartbeat = liveness ladder; Home Flow heartbeat4 = envelope convention. Rename one before either grows.
2. **Duplicated confidence vocabulary.** Two incompatible scales. Home Flow's flat scale cannot express Atlas's four dimensions.
3. **Wrong ownership (mild, acceptable for now).** Home Flow holds its own event log and provenance. Correct while offline; it must be declared *local backlog*, not a second Atlas.
4. **Missing.** No versioned Atlas→HomeFlow **knowledge** contract (the gateway exposes events/observations/proposals only, nothing to *read governed knowledge*). No feng shui research domain anywhere. No rooms/observations/recommendation entities in Home Flow.
5. **Orphaned/deferred.** `src/modules/saint-nick`, proposition scoring, extra hubs — present, deferred, untouched.
6. **Hidden coupling risk.** `heartbeat4-bridge` already anticipates a real transport; without a signed capability it would become an unauthenticated coupling.

## D. Files that a reorganisation would touch

Atlas: `src/modules/steward-research/*` (extended, not moved), new `src/modules/knowledge/*`, new `src/routes/api/public/v1/knowledge.ts`, `src/modules/gateway/lib/capability.ts` (new verb), `src/modules/registry/manifest.ts` (new registries), new migrations. Home Flow: `src/lib/heartbeat4*.ts` (rename + confidence mapping), new `src/lib/atlas-knowledge.*`, `src/routes/_authenticated/home.$propertyId.tsx` (evidence badges), new tables for rooms/observations. **The newly completed Home Flow screen, twin canvas, material system and render pipeline are not moved or rewritten.**

## E. Proposed target structure (per repo, boundaries explicit)

```text
Atlas
  src/atlas/            kernel: identity, spine, manifests      (unchanged)
  src/modules/steward-research/   research + incubation intake  (extended)
  src/modules/research-domains/fengshui/   NEW bounded domain
  src/modules/knowledge/          NEW governed read model + contract builder
  src/contracts/atlas-knowledge/v1/   NEW shared, versioned types (copy-published)
  src/routes/api/public/v1/knowledge.ts   NEW read endpoint
Home Flow
  src/lib/atlas/contract/v1/      copied contract types (never hand-edited)
  src/lib/atlas/client.server.ts  fetch + cache + graceful degradation
  src/lib/continuity.ts           heartbeat4 renamed (envelope convention)
  src/lib/homeflow.server.ts      domain ops                    (unchanged)
  src/components/twin/*           product UI                    (unchanged)
  src/modules/spatial-insight/    NEW: rooms, observations, recommendations
```

Home Flow stays independently buildable: with Atlas unreachable it renders everything except knowledge-derived observations, which degrade to "guidance unavailable".

## F. Proposed contract — `atlas-knowledge/v1`

- **Request** `POST /api/public/v1/knowledge` — `{ contract: "atlas-knowledge/v1", domain: "feng_shui", query: { spatial_entity, orientation?, environment?, intended_outcome? }, traditions?: string[], min_review_state: "approved"|"labelled", locale? }`. Capability required: `read:knowledge.feng_shui`; deny-by-default via existing gateway.
- **Response** `{ contract, knowledge_version, generated_at, items: [{ id, claim_normalised, claim_original?, tradition, school, evidence_type, confidence: {aggregate, source_quality, corroboration, recency, directness}, uncertainty_note, contradicts: [ids], provenance: [{source_id, publisher, retrieved_at, snapshot_ref}], review_state, testability, cultural_context }], unavailable?: [...], notes }`.
- **Never flattened**: `tradition`/`school` are required and no cross-school merge is performed. `evidence_type` separates traditional claim / modern design interpretation / empirical finding / calculation / hypothesis / unknown. Nothing scientifically asserted without `evidence_type: "empirical"`.
- **Versioning**: contract version in path and body; additive-only within v1; Atlas serves N and N-1.
- **Failure**: 200 with `unavailable` reasons where partial; 503 → Home Flow uses last cached snapshot with `stale_since` shown in UI; never a silent empty result.
- **Privacy**: requests carry *shape* (orientation, room type), never addresses, photos, owner identity or property ids.
- **Feedback** `POST /api/public/v1/observations` (existing) with `subject_kind: "feng_shui_claim"` — lands as an observation event only; it can never alter confidence or review state without human review.
- **Offline**: signed snapshot bundle cached in Home Flow, TTL + `knowledge_version` check.

## G. Migration manifest (summary)


| #   | From                              | To                                                    | Reason                                | Import changes    | DB                    | Risk | Validation                             | Rollback         |
| --- | --------------------------------- | ----------------------------------------------------- | ------------------------------------- | ----------------- | --------------------- | ---- | -------------------------------------- | ---------------- |
| 1   | `homeflow src/lib/heartbeat4*.ts` | `src/lib/continuity*.ts`                              | remove collision with Atlas heartbeat | 6 files re-import | none                  | low  | build + existing tests                 | revert rename    |
| 2   | —                                 | Atlas `src/contracts/atlas-knowledge/v1`              | shared typed boundary                 | new               | none                  | low  | type tests both sides                  | delete dir       |
| 3   | —                                 | Atlas `src/modules/research-domains/fengshui`         | bounded research domain               | new               | new tables (additive) | med  | schema + RLS tests                     | drop new tables  |
| 4   | —                                 | Atlas `src/modules/knowledge` + `/v1/knowledge` route | governed read model                   | new               | none                  | med  | contract tests, capability denial test | remove route     |
| 5   | —                                 | HomeFlow `src/lib/atlas/*`                            | consume contract                      | new               | none                  | low  | offline-degradation test               | feature flag off |
| 6   | —                                 | HomeFlow `src/modules/spatial-insight`                | rooms/observations/recommendations    | new               | new tables (additive) | med  | render check on `home.$propertyId`     | drop new tables  |
| 7   | Confidence scales                 | mapping fn in contract layer                          | reconcile vocabularies                | 2 files           | none                  | low  | unit tests                             | revert           |


All DB work is additive migrations. No table is replaced or rewritten.

## H. Approval points

1. Confirm the repos stay separate and the "target structure" is contract-level (Section E) — or state that a true merge is intended.
2. Approve the `heartbeat4 → continuity` rename in Home Flow (touches completed work; rename only).
3. Approve the knowledge contract shape and its privacy rule (no addresses/photos/ids leave Home Flow).
4. Approve creating feng shui research **tables and schema only** — no claim content populated.
5. Approve adding rooms/observations/recommendations to Home Flow, or defer them to a later slice.
6. Confirm feedback stays observation-only, with no automatic promotion path.

Feng shui domain schema is proposed (sources, claims, traditions, contradictions, testability, review state, version history, observed outcomes) but **not populated** — that is a Phase 2 step, and only after point 4 is approved.

> Approve Phase 2 with three amendments: keep HomeFlow `heartbeat4` unchanged; permit only an opaque pseudonymous subject reference across the boundary; and rollback additive tables by disabling them, never dropping data. Implement the Atlas-side slice first. Do not modify HomeFlow or reactivate deferred systems.

Then approve. Keep GitHub connected and don’t run the GitHub agent simultaneously.

&nbsp;