# Atlas Gateway — the customs gate

Atlas becomes something other systems meet through, not another destination app. This arc builds the four pre-interface pieces: a stable external API, a capability registry, context capsules, and a proposal queue.

The governing rule, enforced in code rather than documentation:

> Models may read through Atlas, reason beside Atlas, and propose into Atlas. They do not silently rewrite Atlas.

## 1. Capability registry (built first)

Nothing reaches data until authority exists.

- A **gateway client** registry: each external caller (ChatGPT, Gemini, an HTC scheduling agent, a public research agent) is a first-class identity with a kind, a steward owner, and a lifecycle status.
- **Capability grants** scoped per client: verb (`read`, `observe`, `propose`), subject kind (`property`, `job`, `claim`, `continuity`, …), optional row-level scope, expiry, and revocation. Short-lived and revocable, per the Kernel's capability doctrine — never a role sitting in a column.
- **Token issue and revoke** with hashed storage; the raw token is shown once at issue.
- Every check writes a decision record and emits a spine event (`gateway.capability.granted`, `gateway.request.refused`). Refusals are as auditable as successes.
- Default posture is deny. A caller with no matching grant gets a structured refusal naming the missing capability.

## 2. Atlas Gateway API

One stable, versioned external surface under `/api/public/v1/*` (the only prefix external callers can reach), with bearer capability tokens verified inside every handler — not site auth, not the Supabase user session.

Endpoints, in build order:

```text
GET  /v1/capabilities          what this token may actually do
POST /v1/context/query         request a context capsule
GET  /v1/entities/{id}         a single entity, scoped and redacted
GET  /v1/continuity/{subject}  the continuity view of a subject
POST /v1/events                submit an event into the spine
POST /v1/observations          submit an observation
POST /v1/claims                submit a claim with evidence
POST /v1/proposals             propose a change (never applies it)
POST /v1/trajectories          request forward-looking analysis
```

Cross-cutting behaviour: request id on every call, structured error envelope carrying the refusal reason and stage, idempotency keys on all writes (reusing the spine's existing dedup key), and per-client request accounting. Writes land as events and proposals; no endpoint performs a direct mutation of a registry.

## 3. Context capsules

Instead of exporting the world, Atlas answers with a small, bounded package:

- A capsule builder takes a subject and an intent, resolves the relevant identities, relationships, recent events and claims, and returns a size-capped structure with provenance and confidence attached to every fact.
- Redaction is capability-driven: a research agent sees evidence, not customer contact details. Sealed material (autobiographical source, doctrine) is excluded structurally — it is never a capsule candidate, not merely filtered late.
- Each capsule records what it contained and who received it, so a later question about what a model knew has an answer.

## 4. Proposal queue

External writes are proposals, and the boundary is enforced:

- Submissions enter a pending queue with the submitting client, the target subject, the proposed change, and supporting evidence.
- Atlas evaluates each proposal automatically — capability held, subject exists, coherence and constitutional checks — and either auto-accepts low-risk classes or routes it to a human.
- Doctrine remains constitutionally unpromotable through this path, consistent with the existing research promotion guard.
- A **Gateway Console** at `/more/gateway`: clients, their grants, live request history, and the pending proposal review queue, in the existing glassmorphic Mission Control language.

## Sequencing

1. Capability registry + token issue/revoke + refusal audit.
2. `GET /v1/capabilities` and the shared request pipeline (auth, audit, errors).
3. Context capsules + the three read endpoints.
4. Events, observations, claims write path onto the spine.
5. Proposal queue + evaluation + Gateway Console.
6. Trajectories last — it reads capsules and proposes; it decides nothing.

## Technical notes

- Routes are TanStack file routes under `src/routes/api/public/v1/`, each handler verifying the capability token itself before touching data.
- New module `src/modules/gateway/` owning types, capability evaluation, capsule building, and proposal handling; registered in the registry manifest with its duties declared, like every other registry.
- Storage: new tables for clients, grants, tokens, request log, capsules and proposals, each with RLS and explicit grants; external access goes through the verified-token path, never anon RLS.
- Every gateway action emits to the existing Steward spine under a `gateway.*` prefix, so the gate is visible from the same event stream as everything else.
- The existing MCP server stays as-is; it becomes one caller among many, and can later be re-pointed at the Gateway rather than at tables directly.
