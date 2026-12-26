# Atlas Message Envelope v1

Atlas owns the shared envelope vocabulary. The recipient surface owns consent and interruption decisions. Swarm Home Hub is the first recipient surface. See Skills Foundry [#91](https://github.com/hometradescompany-director/skills-foundry/issues/91) and [#109](https://github.com/hometradescompany-director/skills-foundry/pull/109).

The offline admission function accepts serialized input and a trusted verifier. The verifier must authenticate the exact input bytes, bind the actor to the identity evidence, and check a capability scoped to recipient and purpose. The function does not implement signing or grant permission to interrupt. Use one admission instance per intended replay domain. Its memory and replay protection are bounded and process-local. Deployment requires a durable replay strategy and owner review.

Eligible, duplicate, and coalesced are admission results. Duplicate means an exact retry of an admitted envelope. Coalesced means a distinct liveness envelope was suppressed without admission. Accepted, delivered, observed and acted are separate receipt vocabulary. The offline receipt projection records each independently verified state without inferring any other state. Callers supply provenance and state-specific attestation authorization. The projection is per envelope, owns no persistent evidence, and never issues receipts. No federation transport or dispatch is wired.

## Remaining integration gates

- Bind receipt verification to the existing trusted identity and evidence adapters, with state-specific attestation ownership.
- Validate Atlas and Swarm Home Hub together with synthetic recipient scenarios before wiring transport.
- Establish durable replay and idempotency across restart and across processes. Review bounded recipient admission and backpressure before enabling any live dispatch.
