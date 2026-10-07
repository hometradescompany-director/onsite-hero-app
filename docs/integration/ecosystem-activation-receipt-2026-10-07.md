# Ecosystem activation receipt — 2026-10-07

Authorised by Jarrod Cobb. Bounded activation of EXISTING seams only; no new
registries, no capability widening, no secrets in source.

## Public base
`https://hometradesco.com.au/api/public/v1` (the `onsite-hero-app.lovable.app`
URL 302-redirects here). Bearer `atlas_gw_…` gateway tokens, verified per handler.

## Live gateway clients (unchanged grants)
| Client | Kind | Capabilities |
|---|---|---|
| `homeflow` | product | `read:knowledge.feng_shui`, `observe:entity_map`, `observe:event`, `observe:knowledge.feng_shui` |
| `swarm-home-hub` | federation_peer | `observe:event` scoped `event_names=[swarm.work.result]`, exp 2027-01-02 |

## Live synthetic round trip (homeflow, 1-day test token, revoked after)
| Check | Result |
|---|---|
| `POST /entities` ×2 same external id | 200, same `atlas_entity_id` (idempotent) |
| `POST /events` ×2 same UUID | 200 accepted, then `duplicate: true` |
| no token / unknown token | 401 stage `token` |
| `email` in payload | 422 stage `privacy` |
| `GET /capabilities`, `POST /proposals` | 403 stage `capability` (not granted) |
| `POST /authority` | 404 on live — route exists in code, live build stale → publish |

Synthetic map row disabled after test (not deleted). Test token revoked.
Gateway/integration/federation suites: 19 files, 167 tests passed.

## Typed blockers (counterpart configuration)
- **HomeFlow → Atlas gateway**: issue a production token in More → Gateway
  (shown once in the browser) and store it in HomeFlow as `ATLAS_GATEWAY_TOKEN`
  with base above. Atlas does not relay raw tokens across projects.
- **HomeFlow signed webhooks** (`/api/public/v1/integrations/homeflow/events`):
  blocked — shared secrets unset. Atlas keys: `HOMEFLOW_TO_ATLAS_WEBHOOK_SECRET`,
  `ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET`, `HOMEFLOW_WEBHOOK_URL`,
  `HOMEFLOW_TENANT_REGISTRY`. Same values must be set on HomeFlow by the operator.
- **Swarm outbound**: blocked — no deployed Swarm host. Atlas keys
  `SWARM_HANDOFF_URL`, `SWARM_HANDOFF_TOKEN`; Swarm key `SWARM_ATLAS_INGRESS_TOKEN`.
- **Diamond, Trades, Property, Skills Foundry, Media/World Weaver, SEQ Maps**:
  no gateway client or versioned ingress exists → `declared`/`unknown`. Not
  created here (would be new authority).
