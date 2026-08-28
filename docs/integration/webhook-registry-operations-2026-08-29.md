# Webhook Registry operations — 2026-08-29 (Phase 1)

## Source of truth

Canonical evidence is unchanged and lives only in:

| Concept | Canonical table |
| --- | --- |
| inbound receipt (immutable) | `public.integration_inbound_events` |
| outbound / replay work | `public.integration_outbox` |
| per-attempt evidence | `public.integration_outbox_attempts` |
| alert / audit spine | `public.system_events` (deduped by `dedup_key`) |

"Webhook Registry" is the operator-facing **name of a projection** over those
tables. It is not a second receipt store. No migration was added in this phase;
no existing row is ever rewritten by the registry.

## Vocabulary mapping (requested concept → real substrate)

| Requested | Real Atlas substrate |
| --- | --- |
| webhook receipts table | `integration_inbound_events` |
| `/dev` webhook receipts page | `/more/homeflow-integration-registry` (admin-gated, sibling of the existing `/more/homeflow-integration` console — added as a sibling leaf so the existing console route is not converted into a layout) |
| replay queue | `integration_outbox` + `integration_outbox_attempts` |
| alert/audit store | `system_events` |
| `no_matching_secret` | **not implemented — deliberately not fabricated.** Atlas verifies against exactly one configured secret per direction (`signature.ts`, `config.ts`); there is no candidate-secret or rotation lookup, so the phrase has no precise meaning. The nearest true states are `invalid_signature` and `secret_not_configured`, exported as `SECRET_MISMATCH_OUTCOMES`. |
| payload hash filter | **typed unavailable.** The receipt schema stores no payload-hash column. The filter is accepted, not applied, and returned in `unavailableFilters` with a reason rather than silently ignored. |

## Verification outcome taxonomy

`VERIFICATION_OUTCOMES` mirrors the real `VerificationFailure` union plus
`verified` and `unknown`: `verified`, `missing_headers`,
`unsupported_signature_version`, `malformed_timestamp`, `stale_timestamp`,
`future_timestamp`, `invalid_signature`, `secret_not_configured`, `unknown`.
Outcome is derived from the stored `verification` jsonb; malformed or absent
records project as `unknown`, never as success.

## Registry query surface

- Filters: `eventId`, `deliveryId`, `eventType`, `eventVersion`,
  `correlationId`, `tenantRef`, `peer`, `processingState`, `receivedFrom`,
  `receivedTo` (server-side); `verificationOutcome` (derived, filtered per page);
  `payloadHash` (unavailable, typed).
- Sorts (whitelisted): `received_at`, `occurred_at`, `event_type`, `event_id`,
  `delivery_id`, `event_version`, `tenant_ref`, `processing_state`.
- Pagination: offset window with an extra row fetched for `hasMore`, so no
  expensive exact count is taken. Page size clamped to 100.
- Crafted input is parsed to `null` (token/UUID regexes) and never interpolated.
- Query state is serialisable to URL params via `serialiseRegistryQuery`.
- **No new indexes were added.** Existing indexes cover `correlation_id` and
  `received_at desc`; `dedup_key` and `delivery_id`-shaped lookups are bounded by
  page size. Adding indexes for `event_id` / `event_version` is deferred until a
  real query volume justifies them.
- Authorisation: every server function calls `has_role(admin)` before touching
  `supabaseAdmin`. UI gating is not the boundary.

## Bulk replay

- Dry run performs **zero mutation** (test-enforced).
- Classification: `eligible` / `already_satisfied` (delivered) / `blocked`
  (in flight, or attempt budget exhausted) / `rate_limited` / `unavailable`.
- Limits: 50 global, 20 per tenant, per request; sample bounded to 10.
- Idempotency: FNV-1a over `actor|minute|sorted ids`, claimed by inserting
  `integration.homeflow.bulk_replay_requested` into `system_events` on the
  unique `dedup_key`. A failed claim returns `duplicateRequest: true` and
  queues nothing.
- Queueing resets `status`/`next_attempt_at` on existing outbox rows; delivery
  is still performed by the existing drain worker. No synchronous network loop.
- Inbound receipts are never modified.

## Deferred in this phase (typed, not built)

- **Durable alert policy configuration** (enabled/scope/threshold/window/
  cooldown/severity/recovery). The existing `failure-threshold` watcher already
  provides deduped threshold alerts over canonical outbox evidence with
  `HOMEFLOW_ALERT_WEBHOOK_URL` delivery typed unavailable when unset; a
  configurable policy table is the next step.
- **Scheduled exports** (S3-compatible / outbound webhook, UTC-day partitioning,
  watermark checkpoints, SSRF allowlist). No credentials exist, so this remains
  `configured-but-unavailable`; nothing was stubbed.

## Files

- `src/modules/integration/homeflow/registry.ts` (pure vocabulary/query/plan)
- `src/modules/integration/homeflow/registry.server.ts` (query, lineage, replay)
- `src/modules/integration/homeflow/registry.functions.ts` (admin-gated fns)
- `src/routes/_app.more.homeflow-integration-registry.tsx` (operator surface)
- `src/routes/_app.more.homeflow-integration.tsx` (link only)
- `src/modules/integration/homeflow/__tests__/registry.test.ts`

## Tests

`bunx vitest run src/modules/integration/homeflow` — 10 files, 98 tests passing
(14 new). Typecheck clean. Covers: no fabricated `no_matching_secret`, crafted
identifier rejection, typed payload-hash absence, dry-run non-mutation, bulk
idempotency, burst rate limiting, redaction of the recorded request payload.

## Rollback

Delete the six files above (revert the one-line link in the health console).
No migration, workflow or protected quote-security migration was touched;
`.github/workflows/protected-migrations.yml` is unchanged.

## Typed unknowns

- Payload hash: never recorded — `never_existed` on the canonical receipt.
- Export destination credentials: `not_configured`.
- Multi-secret rotation: `not_implemented` (hence no `no_matching_secret`).
