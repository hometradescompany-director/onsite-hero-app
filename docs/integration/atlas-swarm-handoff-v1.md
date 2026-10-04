# atlas-swarm-handoff/v1 — Atlas ↔ Swarm work hand-off (canonical spec)

Status 2026-10-04. Supersedes the pre-merge forensic baseline. Authoritative
ingress contract: Swarm-Home-Hub `main` after PR #416 (merge f2a193e).

## Four separate planes — do not conflate

| # | Plane | Contract / mechanism | Parties | Purpose |
|---|---|---|---|---|
| 1 | Control plane / registry | Atlas federation declaration (`swarm-home-hub`) + Atlas Gateway admin; administered through the "Swarm Hub Control" Lovable project (intended `https://swarm-hub-control.lovable.app`) | Operators ↔ Atlas | Who Swarm is, which grants it holds, which credentials exist and when they expire |
| 2 | Work hand-off | `atlas-swarm-handoff/v1` carried in `atlas-event/v1` | Atlas → deployed Swarm | Atlas asks Swarm to consider a unit of work |
| 3 | Result evidence | `atlas-event/v1` `swarm.work.result` via Gateway ingest | Swarm → Atlas | Swarm reports the outcome; evidence, never a command |
| 4 | Peer federation | `SwarmHomeFederation/v1` (Swarm PR #417, on main via #324) | Swarm home ↔ Swarm home | One home recognises another as a protocol-compatible peer |

Separately, `SwarmAtlasFederation/v1` (Swarm → Atlas) covers opaque identity mapping, authority questions and residence event replay.

The peer handshake establishes no Atlas authority and does not carry work.

### Control plane rules (plane 1)

- Swarm Hub Control is a **projection/administrative face**, not a second registry or truth store. Canonical truth stays in Atlas: the federation declaration in `src/modules/software/federation-repository-declarations.ts` and the Gateway tables (`gateway_clients`, capabilities, hashed tokens).
- It carries **no work and no results**. Planes 2 and 3 stay direct between Atlas and the deployed Swarm host; the control plane never proxies them.
- **Credential authority** for the Swarm → Atlas result token remains the Atlas Gateway (`issueGatewayToken`, raw value shown once, hash stored). Swarm Hub Control may display client/grant/expiry state and initiate rotation through Atlas admin, but must not mint, store or relay raw tokens.
- The shared ingress secret (`SWARM_HANDOFF_TOKEN` in Atlas = `SWARM_ATLAS_INGRESS_TOKEN` on the Swarm host) is set by an operator in each environment's secret store; neither project holds it in source.
- Edge state: **declared**. No Atlas code calls Swarm Hub Control and no control-plane API contract exists yet; none is invented here.

## Outbound: Atlas → Swarm

- `POST /swarm-home/events`, `Content-Type: application/json`, `Authorization: Bearer <token>`.
- Atlas secrets: `SWARM_HANDOFF_URL` (full events URL), `SWARM_HANDOFF_TOKEN`.
- Swarm secret: `SWARM_ATLAS_INGRESS_TOKEN` — the same shared value as `SWARM_HANDOFF_TOKEN`. Never in source, docs or CI.
- Envelope: valid `atlas-event/v1` (`contract`, `event_id` UUID, `name = atlas.work.requested`, `occurred_at`, opaque `subject_ref`, `source_sequence` null) with top-level `handoff_contract = atlas-swarm-handoff/v1`, `work_kind`, `parameters` (JSON object). `payload` is kept so the body is still a valid atlas-event/v1 event; Swarm treats it as unknown and non-authoritative.
- Atlas records the request on its event spine before delivery (dedup `swarm-handoff:<event_id>`) and runs the atlas-event/v1 PII scan over all parameters.

### Swarm responses
- `202` `{ ok: true, accepted: true|false, correlation_id, result? | refusal.reason }` — accepted **or deliberately refused**. Both preserve `event_id` as `correlation_id`; Atlas treats a mismatch as `correlation-mismatch`.
- `401` bad/missing bearer · `503 federation_not_configured` · `415` · `413` · `400` invalid envelope · `500`.
- Atlas returns typed absences: `not-configured`, `unreachable`, `delivery-failed`, `correlation-mismatch`.

## Return path: Swarm → Atlas

- Existing Gateway ingest `POST /api/public/v1/events`, Bearer Atlas gateway token (`atlas_gw_…`). No second result protocol.
- Event `name = swarm.work.result`, `event_id` derived deterministically from the request id (replay-safe), `payload.correlation_event_id = <request event_id>`, `payload.outcome ∈ completed | refused | failed`.
- Swarm implementation: `AtlasWorkResultReporter` (`src/integrations/atlas/work-result.ts`).
- Atlas reader: `readWorkResult` / `getSwarmHandoffResults`.

## Authority

- Connection authentication never grants work authority. Swarm admission/policy remains authoritative over whether work runs.
- Gateway client `swarm-home-hub` (kind `federation_peer`) holds exactly one grant: `observe:event` with scope `{ event_names: ["swarm.work.result"] }`, 90 days. The events route enforces the narrowing; any other event name is refused at stage `capability`.
- Results are evidence, never commands.

## Edge state (implemented vs declared)

| Part | State |
|---|---|
| Atlas outbound builder + server fn | implemented, tested |
| Swarm ingress (#416) | implemented on main, tested |
| Swarm return reporter | implemented on PR #417 branch (789a1dc), tested; authenticated delivery into Atlas verified 2026-10-04 (accepted, idempotent replay, other names refused 403) |
| Atlas gateway client + narrowed grant | created |
| Atlas gateway token for Swarm | issued 2026-10-04, 90 days, prefix `atlas_gw_MOGza7BJ`; raw value = `atlas_gw_` + Atlas secret `SWARM_ATLAS_GATEWAY_TOKEN`; DB holds hash only |
| Deployed Swarm host / live round trip | unavailable — no deployment exists |
