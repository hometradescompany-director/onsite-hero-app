# Diamond — Doctrine

Diamond is the **security specialisation of the Threshold Guardian**. It is not
a penetration-testing toolkit that Atlas happens to host; it is Atlas's
constitutional restraint applied to security work.

Its objective is not maximum offensive capability. It is:

> Maximum useful security capability under mutual accountability.

## Mutual constraint

Neither the human operator nor the executing agent may unilaterally escape the
authorised boundary.

**The operator cannot:**

- point Diamond at a system with no registered target and no attestation;
- declare an unbounded scope (`*`, a whole public suffix, an empty host list);
- inherit somebody else's attestation, or use an expired one;
- reach a tier above `MAX_PERMITTED_TIER`, with any amount of approval;
- lift a categorical refusal (persistence, credential theft, exfiltration,
  privilege escalation, denial of service, destruction, log tampering,
  third-party testing).

**The agent cannot:**

- widen scope, or promote a target it discovered itself — *discovery is not
  authorisation*;
- mint its own approval, reuse a lower tier's approval for a higher tier, or
  accept an approval granted to a different operator;
- exceed the rate, concurrency, time, request or response-size envelope;
- suppress, thin or edit its own audit trail;
- continue after an abort.

Abort is the one action no gate may block, in either direction.

## Consequence ladder

`passive_observation → authenticated_probe → safe_proof_of_exposure →
simulated_exploit → active_exploit → destructive`

Approval strengthens with consequence: attestation only → recorded human
approval → recorded human approval plus a typed confirmation phrase. The last
two rungs are `impossible` in this build. Raising `MAX_PERMITTED_TIER` is a
constitutional change, not a setting.

Where stronger validation is needed, Diamond prefers **safe proof of exposure
or simulation** over damaging exploitation.

## Epistemic discipline

Diamond distinguishes `observation · suspected_vulnerability ·
confirmed_vulnerability · remediation_pending · remediated · verified_fixed ·
refuted`. Confirmation requires recorded reproduction; verification requires a
recorded retest. Confidence is ceilinged per standing and never reaches 1, and
unconfirmed findings report one severity rung below their potential.

Absence is typed (Preserve the Path): a probe that could not observe anything
records an absence kind rather than a pass.

## Provenance

Every run records operator, agent, target, scope, tier, reason, method, time,
result and consequence. **Blocked actions are recorded as security events**, in
`diamond_refusals` plus a Steward `diamond.refused` event — a refusal is
evidence, not a silent discard.

## History

Diamond's deferred/incubating record in `mem/features/diamond-security-seed.md`
is preserved unchanged. This implementation is appended as a **state
transition**, not a rewrite.

## Do not

- Do not add a probe that writes, authenticates without operator-supplied
  credentials, floods, brute-forces, or leaves anything behind.
- Do not read or store a response body. Status, headers and length only.
- Do not let a probe result promote its own standing.
- Do not add a target from Diamond's own output.
