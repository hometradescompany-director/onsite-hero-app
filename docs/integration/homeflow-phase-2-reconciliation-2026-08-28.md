# HomeFlow ↔ Atlas Phase 2 — historical intent and current-state reconciliation

Docs-only. Written 2026-08-28 against repo head `6ba008eca5f286cbb388865a5095cd27a39d1afe`.
Nothing here changes runtime code, endpoints, migrations, capabilities or seeded data.
This is an amendment to existing provenance (see `mem/features/atlas-homeflow-integration.md`,
`mem/features/atlas-knowledge-contract.md`, `src/modules/knowledge/LEDGER.md`), not a new
architecture system.

## HISTORICAL INTENT (preserved verbatim in substance)

- Atlas ships additive, versioned capability *before* HomeFlow consumes it; `/api/public/v1/*`
  stays backward-compatible.
- HomeFlow's first gateway capability was to begin read-only with `read:knowledge.feng_shui`.
- The `feng_shui` domain and schema existed with **no claim content**; traditions and schools are
  never merged and **no aggregate feng shui score** may exist.
- `/api/public/v1/entities` was described as a genuine gap: an idempotent, privacy-preserving
  external identity registration endpoint was required.
- `/api/public/v1/knowledge-outcomes` must land external observations with `promoted = false`.
- `src/contracts/atlas-knowledge/v1/index.ts` is a published, copyable artifact: additive changes
  within v1 only; breaking changes must become v2.

## CURRENTLY VERIFIED

1. **Knowledge contract (authoritative).** `src/contracts/atlas-knowledge/v1/index.ts` —
   token `atlas-knowledge/v1`, `SUPPORTED_CONTRACTS = ["atlas-knowledge/v1"]`.
   Request: `{ contract, domain, query{ spatial_entity, orientation?, environment?,
   intended_outcome? }, traditions?, min_review_state?, subject_ref?, limit? }`.
   Response: `{ contract, domain, knowledge_version, generated_at, items[], unavailable[], notes }`.
   Exposed review states: `approved`, `labelled` only. Privacy boundary: `SUBJECT_REF_PATTERN`
   `^[a-z0-9_:-]{8,128}$`, plus `FORBIDDEN_REQUEST_FIELDS` refused loudly (422, `privacy` stage),
   never stripped. Domain support in code: `KnowledgeDomainSlug = "feng_shui"`.
   Served by `src/routes/api/public/v1/knowledge.ts`; shaping in
   `src/modules/knowledge/lib/contract.ts` and `lib/query.server.ts`.
2. **Outcomes.** `src/routes/api/public/v1/knowledge-outcomes.ts` returns `promoted: false` and
   states that only human review alters review state or confidence. Intent holds.
3. **Event ingest.** Contract token `atlas-event/v1` in `src/modules/gateway/lib/event-ingest.ts`;
   endpoint `src/routes/api/public/v1/events.ts`. Consumer owns event identity (UUID idempotency
   key), supplies its own `occurred_at`; `source_sequence` is recorded, never required, never used
   for ordering. Same forbidden-field privacy refusal as the knowledge contract.

## SUPERSEDED

4. **The `/api/public/v1/entities` gap is closed.** Implemented at
   `src/routes/api/public/v1/entities.ts`, pure boundary logic in
   `src/modules/entity-core/lib/external-map.ts` (contract token `atlas-entity/v1`), server side in
   `src/modules/entity-core/lib/external-map.server.ts`, tests in
   `src/modules/entity-core/__tests__/external-map.test.ts`, storage in
   `supabase/migrations/20260808023852_830531c7-134b-4eca-b843-282448e282d0.sql`
   (`external_entity_map` + unique index `external_entity_map_identity_uniq`).
   Resolve-or-create is keyed by `(client_id, external_type, external_id)`; re-pointing is refused.
   Any older instruction describing this as an open gap is historical only.

## STILL OPEN

5. **Feng shui research/seeding.** No `INSERT` of `fengshui_claims` exists in
   `supabase/migrations/`; only the `feng_shui` domain row is seeded
   (`supabase/migrations/20260807150010_...sql`). The schema remains a vessel. No claims authored
   here.
6. **Token / capability issuance** for the HomeFlow gateway client remains an operational
   prerequisite before any remote sync. Nothing was minted, rotated or widened in this task.

## Standing rules restated

- Historical HomeFlow hand-authored shapes that differ from the files cited above are
  **consumer-side contract drift**. They are not justification to mutate Atlas v1 in place.
- Do not turn on or widen integration merely to make two drifting consumers agree. Reconcile the
  consumer to the published Atlas contract first, or introduce a deliberately versioned
  compatibility path.
- v1 stays additive; breaking change means `v2`.

**Next safe action:** reconcile HomeFlow's vendored boundary contracts and tests against the
current Atlas contracts cited above before enabling remote sync.

---

## Amendment 2026-08-28 — consumer reconciliation and capability prerequisites

### Consumer-side compatibility path

`src/contracts/homeflow-boundary/v1/index.ts` (`homeflow-boundary/v1`) is the versioned
consumer-side adapter. It renames historical HomeFlow field names onto the current Atlas shapes
(`entity`/`space`/`room` → `query.spatial_entity`, `facing` → `orientation`, `context` →
`environment`, `goal` → `intended_outcome`, `min_state` → `min_review_state`, `schools` →
`traditions`, `ref` → `subject_ref`; `id`/`uuid` → `event_id`, `event_name`/`type` → `name`,
`timestamp`/`occurred` → `occurred_at`, `seq`/`sequence` → `source_sequence`, `data` → `payload`,
`entity_id` → `atlas_entity_id`), plus the flat-root knowledge shape. It also accepts the current
shape unchanged. Every translation is returned as a `DriftNote` so drift stays visible.

Rules the adapter keeps: validation is delegated to the Atlas parsers, so privacy refusals are
unchanged and never laundered; nothing is invented; `checkKnowledgeResponse` reports (never
rewrites) an unexposed review state, an unstated absence, or any aggregate score. A breaking
consumer change becomes `homeflow-boundary/v2` — never an edit to an Atlas v1 contract.

### Contract tests

`src/contracts/homeflow-boundary/__tests__/conformance.test.ts` — 16 tests pinning the current
`atlas-knowledge/v1` and `atlas-event/v1` request shapes, single supported contract tokens, the
exposed review states (`approved`, `labelled` only), 409 on an unsupported token, 422 privacy
refusals at the root, inside `query`, and inside `payload`, the consumer-owned UUID/clock and
`gateway.event:<slug>:<uuid>` dedup key, and the adapter behaviour above. Run before any sync.

### Operational prerequisites for capability/token issuance — NOT PERFORMED HERE

No token was minted, rotated, widened or revoked in this work. Before remote sync a human operator
must, in order:

1. Confirm the `homeflow` gateway client row exists and is enabled.
2. Confirm its capabilities are exactly the least-privilege set recorded in
   `mem/features/atlas-homeflow-integration.md`: `read:knowledge.feng_shui`, `observe:entity_map`,
   `observe:event`, `observe:knowledge.feng_shui`. No `propose` capability.
3. Confirm each capability carries an expiry (`expires_at`), checked by `isCapabilityActive` in
   `src/modules/gateway/lib/capability.ts`.
4. Issue the client credential out of band, store it only on the HomeFlow side, and never commit it.
5. Verify with `GET /api/public/v1/capabilities`, which returns the client's active capabilities and
   the endpoint list — a read that changes nothing.
6. Confirm the conformance suite above passes against the Atlas build being pointed at.

Rollback stays disabling, never dropping: disable the capability or the client.

**Next safe action:** run the conformance suite against the target Atlas build, then complete the
capability checks above before enabling remote sync.

## Addendum — inbound tenant authorisation (2026-08-28)

CURRENTLY VERIFIED: inbound `homeflow.*` events are authorised against a
deny-by-default tenant registry (`src/modules/integration/homeflow/tenant-registry.ts`),
configured through `HOMEFLOW_TENANT_REGISTRY` (JSON array of
`{ tenant_ref, enabled, purposes, capabilities, event_types? }`). With the
variable unset, every inbound event is refused (`registry_not_configured`, 503).
Each event type maps to one least-privilege observation capability; a consumer
declaring more permission than granted is refused
(`permission_context_exceeded`, 403). No token was minted or rotated.

## Addendum — delivery failure thresholds (2026-08-28)

CURRENTLY VERIFIED: after each scheduled drain, the bridge evaluates a rolling
window of outbox failures (`src/modules/integration/homeflow/failure-threshold.ts`,
`failure-threshold.server.ts`). Configurable via
`HOMEFLOW_FAILURE_ALERT_WINDOW_MINUTES` (default 60),
`HOMEFLOW_DEAD_LETTER_ALERT_THRESHOLD` (default 3, critical) and
`HOMEFLOW_BLOCKED_DELIVERY_ALERT_THRESHOLD` (default 10, warning; counts
`failed` + `dead_letter`). Crossing a threshold delivers one SyncAlert per code
per window, deduplicated durably through a `system_events` dedup key so
stateless workers cannot double-notify. Alert bodies carry counts, threshold,
window and top error category only — never envelope payloads, tenants or
credentials. Delivery target remains `HOMEFLOW_ALERT_WEBHOOK_URL`, still
unconfigured; with no target the check reports `no-target-configured`.
The admin health surface shows the same window read-only (never notifies).
