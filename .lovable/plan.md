# Read-only trace: Atlas -> Swarm Home Hub hand-off

Nothing was changed in this pass. Swarm evidence is from public `hometradescompany-director/Swarm-Home-Hub` main @ `c82deaf3` (2026-10-03).

## Atlas side (what asks for the two values)

- **No screen asks for them.** No route or component calls `handWorkToSwarm`, so the request can only come from a server-side call.
- **Server function:** `src/modules/gateway/lib/swarm-handoff.functions.ts`
  - `process.env.SWARM_HANDOFF_URL`: Swarm's address
  - `process.env.SWARM_HANDOFF_TOKEN`: the shared secret
  - Neither is set. The function records `atlas.work.requested` on the event spine first, then returns the typed absence `not-configured`.
- **Outbound request shape:** `POST <SWARM_HANDOFF_URL>`, `content-type: application/json`, `authorization: Bearer <SWARM_HANDOFF_TOKEN>`. The body is a full atlas-event/v1 envelope: `{contract:"atlas-event/v1", event_id, name:"atlas.work.requested", occurred_at, subject_ref, payload:{...parameters, handoff_contract:"atlas-swarm-handoff/v1", work_kind}}` (built in `src/contracts/atlas-swarm-handoff/v1/index.ts`).
- **Return path:** Swarm would post `swarm.work.result` to Atlas `/api/public/v1/events`, with `payload.correlation_event_id` set. That path uses a separate Atlas gateway client credential, not `SWARM_HANDOFF_TOKEN`.
- **Federation declaration:** `src/modules/software/federation-repository-declarations.ts` (swarm-home-hub) declares only the read scope `authority.swarm.residence`. The outbound work edge is not promoted.

## Swarm side (what it actually accepts)

- **Web transport:** `src/platform/web-transport.ts` (`SwarmHomeWebTransport`). Routes, relative to a host-chosen `basePath` (`/swarm-home` in scripts):
  - `GET /health`
  - `GET /tools`
  - `POST /tools/<toolName>`, with body `{arguments:{...}}` or bare args
  - Anything else returns 404. No route accepts an atlas-event/v1 envelope or `atlas.work.requested`.
- **Credentials:** the transport checks no header itself. It calls a host-supplied `admitToolCall(request, tool)` guard. With no guard, read tools are open and state-changing tools fail closed with 403.
- **Where the guard gets credentials:** only `scripts/play.mjs`, the local playable demo. That demo checks the `x-swarm-play-token` header against `process.env.SWARM_PLAY_TOKEN`, falling back to a random UUID. It binds to `127.0.0.1:8787` unless `SWARM_PLAY_ALLOW_EXTERNAL=1`. `scripts/demo.mjs` has no guard. No code accepts `Authorization: Bearer`.
- **Production deployment:** none found. There is no hosting config (Vercel, Netlify, Wrangler, Docker or fly). The workflows are CI, demo smoke and a private verification relay (`PRIVATE_REPO_READ_TOKEN` for git fetch only). There is no production URL and no production secret.
- **Atlas direction that does exist:** Swarm to Atlas only. Swarm publishes `swarm.residence.*` through atlas-event/v1 into Atlas ingest (`docs/ATLAS_EVENT_DELIVERY.md`, `src/integrations/atlas/federation.ts`). Swarm has no receiver for Atlas work and no `swarm.work.result` event.

## Verdict

- **"Swarm address" (`SWARM_HANDOFF_URL`)** means the full URL Atlas POSTs the envelope to. Today nothing valid exists to enter. The only real endpoints are `/<basePath>/tools/<name>`, which expect tool arguments, not an envelope, and run only on localhost.
- **"Token" (`SWARM_HANDOFF_TOKEN`)** means the Bearer secret Atlas sends. Swarm does not read Bearer. Its only working check is the demo-only `x-swarm-play-token`, so a Bearer value would be ignored, and mutating calls would get a 403.
- **Contract status:** implemented on the Atlas side only, with unit tests. It is declared, not implemented, as an end-to-end edge. Both shape and header mismatch Swarm.
- **Still missing:**
  1. A deployed Swarm host with a public URL.
  2. A production `admitToolCall` guard with a defined credential (header name and secret source).
  3. Agreement on one shape: either Atlas calls `POST /tools/<name>` (Atlas adapter change), or Swarm adds an atlas-event/v1 work receiver (Swarm change).
  4. Swarm emitting `swarm.work.result` back with an Atlas gateway client credential.

Until 1 and 2 exist, both fields should stay empty. Atlas then correctly records each request and reports `not-configured`.
