# Atlas Gateway — the customs gate

Atlas is not another destination application. It is the continuity and stewardship layer other systems meet through.

## The rule

> Models may read through Atlas, reason beside Atlas, and propose into Atlas.
> They do not silently rewrite Atlas.

This is enforced in code, not documentation. No gateway endpoint mutates a registry. Reads return bounded capsules; writes land as events, observations, claims or proposals.

## Structure

1. **Capability registry** — `gateway_clients`, `gateway_capabilities`, `gateway_tokens`. Every external caller is a first-class identity holding short-lived, scoped, revocable grants. Default posture is deny; a caller with no matching grant receives a structured refusal naming the missing capability.
2. **Gateway API** — `/api/public/v1/*`. One stable versioned surface, bearer capability tokens verified inside every handler.
3. **Context capsules** — bounded, redacted, provenance-carrying packages. Never a database dump. Every capsule handed out is recorded.
4. **Proposal queue** — external submissions are evaluated, and important ones wait for a human.

## Sealed material

Doctrine and autobiographical source material are structurally excluded from capsules — they are never capsule candidates, not merely filtered late. Doctrine cannot be promoted through the proposal path, consistent with the research promotion guard.

## Audit

Every gateway action, allowed or refused, writes a `gateway_requests` row and emits a `gateway.*` event onto the Steward spine. Refusals are as auditable as successes.

## Registry duties

- **Identity** — `gateway_clients.slug` + uuid.
- **History** — `gateway_requests` + `system_events (gateway.*)`.
- **Provenance** — every capsule fact carries source and confidence.
- **Relationships** — client holds capabilities, issues tokens, receives capsules, submits proposals.
- **Emits** — `gateway.client.registered`, `gateway.capability.granted`, `gateway.capability.revoked`, `gateway.token.issued`, `gateway.token.revoked`, `gateway.request.served`, `gateway.request.refused`, `gateway.capsule.issued`, `gateway.proposal.submitted`, `gateway.proposal.reviewed`.
- **Subscribes** — nothing. The gate observes; it does not react.
- **Audit** — request log + spine, both append-only.
