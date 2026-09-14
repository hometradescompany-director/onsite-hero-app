# Diamond Shield Hardening Request v1.1

Max-effort defensive hardening pass for Diamond.

This successor tightens v1 around one operating rule:

> Diamond does not go anywhere it does not need to be.

## Mission

Turn Diamond into a serious defensive security instrument for systems the operator owns or is explicitly authorised to assess. Optimise for small, bounded mysteries: identify one concrete exposure, preserve the evidence, remediate it, verify the fix, close the branch and move on.

The goal is not broader offensive reach. It is to make defensive validation and constrained pentesting cheap, boring, inspectable and hard to misuse.

## Non-negotiable boundary

- No third-party testing.
- No ambient internet discovery, crawling, autonomous host discovery, lateral traversal or target promotion.
- Discovery is never authorisation.
- A link, redirect, DNS relationship, subdomain, API reference or neighbouring system never widens scope.
- No credential theft, credential harvesting, persistence, exfiltration, lateral movement, malware deployment, privilege escalation, denial of service, destructive action, log tampering or scope self-expansion.
- Active exploitation and destructive tiers remain categorically impossible.
- Do not add offensive capability merely to prove the guard can refuse it.
- Abort remains unconditional and propagates immediately.
- No response bodies are stored. Prefer HEAD or header-only / bounded metadata reads where the probe can remain meaningful.
- Every permitted, refused, aborted, inconclusive, remediated and verified-fixed state remains inspectable with provenance.

## First-release network posture

1. Exact registered origins first. Do not generalise a target to adjacent hosts.
2. No wildcard host scope in the hardened default path. If legacy wildcard support must remain for compatibility, keep it disabled unless separately and explicitly attested, and test that it cannot cross registrable-domain or public-suffix boundaries.
3. Redirects never grant scope. Do not automatically follow a redirect to another origin. Record it as evidence and stop.
4. Operator-provided URLs and probe paths only. No crawler, spider or autonomous path discovery in this pass.
5. Keep authenticated probing deferred in this hardening pass unless an existing test proves it is already required. Do not add new credential-handling code.
6. Keep public passive/configuration assessment and simulation as the useful ceiling. Simulation must not issue exploit traffic to the target.
7. Reduce network appetite wherever practical: lowest meaningful request count, concurrency 1 where sufficient, explicit per-host pacing, bounded response metadata, deterministic stop conditions.

## Hardening targets

1. Bind every consequential approval to **run + target + tier + operator + issue time + expiry + single-use state**. Refuse replay, transplant, null-target widening and runtime-injected binding.
2. Refuse malformed, stale or future-dated approvals and attestations. Treat parse failure as refusal, never as freshness.
3. Make target identity precise enough that a request cannot change protocol, host, port or path class without a fresh scope decision.
4. Harden redirect handling, DNS/URL normalisation and unsafe URL forms so execution cannot escape the declared origin by interpretation trick.
5. Make every probe declare consequence tier, exact request cost, method, evidence expected, absence semantics and remediation. Unknown probes fail closed.
6. Keep response bodies unread/unpersisted. Add tests that prove body-reading cannot creep back in accidentally.
7. Strengthen emergency-stop propagation and make every post-abort execution attempt refuse deterministically.
8. Add regression coverage for approval replay, run mismatch, target mismatch, operator mismatch, stale/future approval, null-target approval, scope widening, wildcard/public-suffix escape, redirect escape, URL confusion, discovered-target escalation, unknown probe and envelope exhaustion.
9. Make remediation and retest first-class: finding -> remediation_pending -> remediated -> verified_fixed only with recorded retest evidence.
10. Improve the operator surface so scope, authority, current tier, request envelope, refusal reasons, provenance, finding standing and retest state are visible before action.
11. Keep Atlas constitutional primitives shared. Diamond remains a bounded security specialisation and does not acquire general Atlas authority.
12. Preserve the original seed and every later transition. Add a concise hardening receipt explaining what changed, what stayed impossible and what remains deferred.

## Success condition

A defender can point Diamond at one explicitly registered system, run a deliberately small assessment, understand exactly what was observed and why it matters, remediate the issue, retest it and export an evidence packet. Diamond cannot silently wander, broaden the target, follow a discovered relationship, reuse authority or turn uncertainty into permission.

When a mystery is not safely answerable inside the current boundary, the correct Diamond result is **typed unknown / inconclusive**, not escalation.
