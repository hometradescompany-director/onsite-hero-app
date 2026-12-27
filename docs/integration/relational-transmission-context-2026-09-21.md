# Relational transmission context

Date: 2026-09-21

## Origin

An operating observation exposed a useful systems distinction: materially equivalent
reassurance can produce a different recipient response when the transmitter,
relationship history, timing, provenance and communication mode differ.

The useful system knowledge is not "trusted people are always right." It is:

> message content is not message effect.

Carrier context is evidence that may help explain an observed effect. It is not
authority, human worth, truth, or permission.

## Architecture gate

### What does it own?

Nothing new. The implementation is a pure projection over Atlas's existing
Communication + Relationship + Provenance + Event + Time substrate.

### What does it know?

Only opaque communication/content/identity/relationship/event/provenance
references, timing, channel/presence and an optional observed recipient-effect
event.

### What events does it emit?

None. This first slice is deliberately projection-only. If a recipient state
change is recorded elsewhere, its existing event identity is referenced rather
than copied.

### What relationships does it maintain?

None persistently. The projection exposes:

- communication -> source identity;
- communication -> recipient identity;
- communication -> relationship edge;
- communication -> provenance evidence;
- communication -> observed-effect event.

## Guardrails

- No aggregate human trust score.
- No source prestige score.
- No relational context may grant authority.
- Same-content/different-effect comparison yields an observed association only
  when both effects are themselves observed.
- Changed carrier context is not silently promoted into a causal claim.
- Missing context remains explicit absence, never fabricated certainty.

## Swarm boundary

Swarm Home Hub may carry only opaque relational-context references in a ready
handoff. It does not receive raw human communications, names, relationship
history, effect labels or scores through the handoff.

A dedicated Atlas resolution contract does not yet exist. That remains a typed
absence rather than being smuggled through `atlas-authority/v1`.
