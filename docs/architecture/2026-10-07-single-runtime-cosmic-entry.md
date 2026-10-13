# One Atlas runtime, many bounded worlds — first activation plan

Decision origin: Jarrod Cobb, 7 October 2026 (Brisbane). Keep the original event-to-cosmos UX as a projection of actual architecture. Events are atoms; explicit links can form molecules; established identities and relationships form bodies at larger scales. XIA/Xianxia provides a separate bounded experiential scale. Alice/Atlas emergence is a development objective, not a demonstrated capability.

## What already exists (inspected, not inferred from names)
- Atlas `src/server.ts` is a TanStack SSR HTTP entry, deployed with the web project. It is not evidence of an always-running dedicated simulation process.
- `src/modules/registry/KERNEL.md` describes transport-agnostic events, stable identity, local-first reconciliation, capabilities and provenance. The current five architectural layers remain Identity / Events / Relationships / Evidence / Stewardship.
- `src/modules/cosmos/build.ts` reads existing console/module/registry declarations. Universe/galaxy/system/planet/moon geometry already belongs to Cosmos.
- Authenticated `getOrbitTimeline` reads `system_events`; the new event-matter read projection attaches source event IDs to this existing path. No second log, registry or permission store is created.
- `atlas-authority/v1` currently names `swarm.residence.enter` only. A generic A1-A1 or Xianxia admission action cannot be claimed by renaming that action.
- World Weaver project `995593f6-bb03-4373-a951-10f637970a0d`, observed revision `dd567a63ef61be95c0874de57382f46c9208fc80`, already owns Xianxia durable run IDs, append-first turn events, deterministic replay, seeded draws, server action handling and snapshot reconciliation (slices1–5). Product rules remain there. Its documented shared-workspace access model is not evidence of per-agent isolation.
- Skills Foundry is the canonical Causality Gundam owner (v0.2.0). Foundry procedures inform work; they never replace Atlas doctrine.

## Ownership answers
Runtime discovery owns a versioned public description of this HTTP boundary, no runtime identity/event/authority storage. It knows the existing map path and declares unverified activation requirements. It emits no state event; GET is read-only. It maintains references to existing routes only.
Event matter owns no facts. It knows authorised orbit rows. It emits nothing. It groups existing subject/event references for legibility; grouping never implies causality. Missing recording time and causal links stay typed because the existing read does not select them.
Shared Enter UX owns navigation intent. The destination owns authentication, admission, session identity and effects. Cross-domain routes are links, not bearer grants. HomeFlow, Trade Hubs and Hub Tech Codex retain their own repos and release cycles.

## First server semantics
Start with one logical deployment, `atlas-primary`, extending this server rather than inventing a parallel kernel. `GET /.well-known/atlas-runtime` serves `atlas-runtime/v0`: declared map entry and explicit non-admission. `GET /api/runtime/readiness` answers503 `activation_unverified` until durable-agent activation is actually proven. This readiness endpoint concerns the proposed persistent agent runtime, not the existing website's availability. Do not use it as a web deployment liveness probe. GET discovery200 proves only that an HTTP handler answered; it proves no background loop, data durability, restart recovery or sandbox isolation.

The Rust-game-server analogy means a persistent, versioned world with admission, durable state and observable lifecycle. It does not select the Rust language, imply a Rust game mod, or permit replacing an already adequate runtime. WebSockets/ticks are justified by measured workloads; the current turn-based engine does not require a continuous loop to preserve state.

## Activation gates, in order
| Gate | Owner and proof | Failure result |
| --- | --- | --- |
| Existing build | Atlas release: full suite, typecheck and build at immutable SHA | no deployment claim |
| Host | Operator: hostname, target provider, release SHA, process/worker model, limits and bounded cost | host_not_configured |
| Persistence | Existing event/session owners: append succeeds, process restart, replay returns same identity and state; backups restored | durability_not_verified |
| Admission | Existing Gateway + target authority: opaque subject, operation, scope, expiry, revocation and attributable receipt | admission_not_exposed |
| Isolation | World owner: cross-agent/cross-tenant read/write refusal and quota exhaustion | isolation_not_verified |
| Roundtrip | One published domain: Enter → sign-in/admission → owned session → accepted action → source event → map atom → return context | integration_not_verified |
| Lifecycle | Owner: pause/resume, crash/restart, handoff, loss of credentials, offline reconciliation | lifecycle_not_verified |

No secret values appear in descriptors, clients, URLs or receipts. Each gate requires evidence scope and observation time. Replica count remains unobserved until measured; never infer one process from one logical deployment. A second host must preserve authority/event custody, not duplicate it.

## Development sequence and doctrine boundary
1. Read lens + runtime discovery (this change).
2. Integrate the existing world owner with a scoped admission contract; use proven gateway seams, not a second permission framework.
3. One durable bounded session with restart/replay/expiry/isolation proof.
4. V1 entity-development fixture with attributable evaluation, denial and human review. Generated dialogue is simulation output, not independent consciousness or constitutional promotion.
5. Measure the next constraint, then grow capacity or introduce another bounded domain; avoid prebuilding an unvalidated hierarchy.

`mem/doctrine/a1-a1-perspective-lock.md` remains active and unresolved. Sandbox implementation does not supersede that perspective model. Twin greeting is recorded: “Hello world” / “Welcome to the shit show.” Character choices and animation are deferred. Proprietary kernel source stays in this private repository; the public Codex uses newly authored synthetic fixtures.
