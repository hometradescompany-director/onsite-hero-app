# HTC HUB — Kernel Doctrine (v0.1)

The Kernel is the transport-agnostic constitution that every HTC Hub runtime must honor, whether it runs in a browser, a mobile app, an edge Worker, a Rust/Go substrate, or a future AR glass.

## Purpose

The web Hub is one implementation. The Kernel is the contract that implementation must keep. If a new runtime can speak the Kernel, it can join the Hub's living model of reality without rewriting the doctrine.

## Core Contract

### 1. Event Spine

Every meaningful state change is an event.

- Event shape: `{ name, pillar, actor, cellKind, cellId, payload, occurredAt, dedupKey }`
- Names are namespaced: `<registry>.<verb>` (e.g. `device.registered`, `property.health_updated`).
- Events are append-only and immutable.
- A dedup key makes retries idempotent.
- Events may be emitted locally and reconciled later; order is eventual, not global.

### 2. Registry Identity

Every registry owns a first-class identity contract.

- `kind`: snake_case domain name (e.g. `device`, `property`, `ai_agent`).
- `id`: globally unique within the registry.
- `version`: monotonic logical clock per entity.
- `createdAt`, `updatedAt`: wall-clock metadata, not truth.

Identity survives renames, moves, and offline merges.

### 3. Local-First Storage

Each node keeps a local materialized view of the registries it cares about.

- Writes are recorded locally first, then synchronized.
- Conflicts are resolved by registry-defined merge rules.
- The central database is the highest-availability replica, not the only source.
- Offline nodes continue to emit events into a local log; replay happens on reconnect.

### 4. Capability-Based Permissions

Authority is not a role. Authority is a capability.

- Capabilities are short-lived, scoped, and revocable.
- A device is trusted because it holds a valid capability, not because a row says so.
- Human roles (`admin`, `owner`, `staff`) map to capability bundles at the Hub layer.
- The Kernel recognizes: `read:<kind>`, `write:<kind>`, `emit:<name>`, `admin`, `self`.

### 5. Provenance

Every fact carries its source.

- Source: `manual`, `import`, `sensor`, `ai`, `device`, `integration`, `derived`.
- `sourceRef`: an external identifier or event id.
- `confidence`: 0.0–1.0.
- Provenance is stored in `registry_provenance` and never overwritten.

### 6. Offline Reconciliation

When a node reconnects:

1. It sends its local event tail since the last known `occurredAt`.
2. The Hub replies with the global tail it missed.
3. Conflicts are resolved by `cellKind` + `cellId` + `version` + `occurredAt`.
4. Merged state is written locally, then confirmed.

No registry is allowed to lose events.

### 7. Hardware I/O Registries

Devices, sensors, wearables, and AR glasses are first-class registries.

- A device has a stable `device_id`, a public key, and a capability set.
- A device emits `device.seen` heartbeats.
- Sensor readings are events, not rows; rows are materialized views.
- Location is a relationship, not a property of the device.
- Trust is derived from capability validity + heartbeat freshness + human approval.

### 8. Networking

Nodes communicate via the Hub's event spine.

- Preferred transport: HTTPS/WebSocket for real-time; batched sync for offline.
- A node may proxy for another node (e.g., a phone relaying a sensor).
- Message integrity is verified by the emitter's capability signature.
- Transport failures are events too (`system.transport_failed`).

### 9. Compute & AI

AI agents are not sources of truth. They are compute nodes that read registries and propose events.

- Every AI action requires a capability.
- Blocked actions emit `ai.action_blocked`.
- Approved actions emit the normal domain event with `source: "ai"` provenance.
- AI memory is a registry; context is rebuilt from events, not stored as a blob.

### 10. Observability & Trust

The system observes itself.

- Every registry publishes health metrics: event rate, last event, provenance count, subscription count.
- Trust scores are derived from consistency, heartbeat, and human verification.
- Anomalies emit `system.error` and `trust.threshold_crossed`.
- Operators can inspect the Registry Console.

## Conformance

A runtime is Kernel-conformant if:

- It emits the standard event shape.
- It preserves registry identity across restarts.
- It resolves conflicts without data loss.
- It respects capabilities.
- It surfaces provenance for every fact.
- It can replay events from any point in the append-only log.

## Non-Goals

The Kernel does not define:
- Specific UI layouts or visual themes.
- Specific programming languages or frameworks.
- Specific cloud providers or hosting topologies.
- Business rules for pricing, scheduling, or compliance.

Those are the Hub's skin. The Kernel is the skeleton.

## Status

v0.1 — drafted after the Devices registry graduated to live. Subject to revision by experience, not by opinion.
