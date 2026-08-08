---
name: Atlas–HomeFlow Integration Boundary (Phase 2A, Atlas side)
description: The HomeFlow gateway client identity, atlas-entity/v1 registration and atlas-event/v1 ingestion contracts, and their idempotency and privacy rules.
type: feature
---

Recorded 2026-08-07. Atlas side only; HomeFlow untouched.

## Consumer identity

One gateway client, `homeflow`, holds narrowly scoped capabilities. Atlas verbs
stay `read` / `observe` / `propose`; `observe` is the least-privilege write verb
at the gate, so the requested "write:" scopes are expressed as:

| Requested | Atlas capability |
| --- | --- |
| read:knowledge.feng_shui | `read:knowledge.feng_shui` |
| write:entities.external_map | `observe:entity_map` |
| write:events.homeflow | `observe:event` |
| write:knowledge_outcomes.feng_shui | `observe:knowledge.feng_shui` |

No `propose` capability. No gateway endpoint mutates a registry.

## Contracts

- **`atlas-entity/v1`** — `POST /api/public/v1/entities`. Resolve-or-create keyed
  by `(client_id, external_type, external_id)`, backed by the unique index
  `external_entity_map_identity_uniq`. The same external identity always returns
  the same `atlas_entity_id`. Re-pointing an identity to a different Atlas kind
  is **refused** (409) and left to human reconciliation.
- **`atlas-event/v1`** — `POST /api/public/v1/events`. The consumer owns the
  event identity: a stable UUID is the idempotency key, scoped per client as
  `gateway.event:<slug>:<uuid>` on `system_events.dedup_key`. `occurred_at` is
  the consumer's own clock; arrival order is never occurrence order.
  `source_sequence` is recorded when offered, never required, never used for
  ordering by Atlas. Replays return the first landing with `duplicate: true`.

## Privacy

`external_id` and `subject_ref` must be opaque pseudonymous tokens
(`^[a-z0-9_:-]{8,128}$`). Address, coordinates, photo, property id, owner,
email, phone and name are **refused with a `privacy` refusal stage** (422),
including when hidden inside `metadata` or `payload` — never silently stripped.

## Rollback

`external_entity_map` rows carry `enabled`; withdrawal is disabling, never
dropping. Only staff may read the map; all writes go through the audited gate.
