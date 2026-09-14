# Diamond Shield Hardening Request v1

Max-effort defensive hardening pass for Diamond.

## Mission

Turn Diamond from a beautiful bounded security shell into a serious defensive security instrument without turning it into an offensive toolkit.

The objective is to make authorised security testing safer, more inspectable, more reproducible and harder to misuse. Treat hacking as an increasingly unnecessary profession by making defensive validation, constrained pentesting and remediation verification cheap, bounded and routine.

## Non-negotiable boundaries

- Only systems the operator owns or is explicitly authorised to test.
- Discovery is never authorisation.
- No credential theft, persistence, exfiltration, lateral movement, malware deployment, privilege escalation, denial of service, destructive action, log tampering or scope self-expansion.
- Active exploitation and destructive tiers remain categorically impossible.
- Abort remains unconditional.
- No response bodies are stored.
- Every permitted, refused, aborted, inconclusive and remediated state remains inspectable with provenance.
- No connection or discovered relationship grants permission.

## Hardening targets

1. Bind approvals to run + target + tier + operator + bounded lifetime so approvals cannot be replayed or transplanted.
2. Refuse stale/future-dated approvals and malformed attestations.
3. Keep network targets bounded and protect against scope confusion, redirects and unsafe URL forms.
4. Make every probe declare exact consequence tier, request cost, method, expected evidence and remediation.
5. Ensure probes never read/store response bodies and never follow redirects outside the authorised scope.
6. Add deterministic refusal reasons and typed absence rather than optimistic passes.
7. Strengthen emergency-stop propagation and post-abort refusal.
8. Add security regression tests for approval replay, target mismatch, stale approval, scope widening, redirect escape, discovered-target escalation, unknown probes and envelope exhaustion.
9. Improve the Diamond console so operators can inspect scope, authority, tier, envelope, refusal reasons, provenance, findings standing and remediation/retest state before acting.
10. Prefer safe proof of exposure, configuration analysis and simulation over exploit execution.
11. Keep Atlas constitutional primitives shared; Diamond remains a bounded security specialisation and does not become general Atlas authority.
12. Preserve prior seed/provenance and document every state transition.

## Success condition

A competent defender should be able to use Diamond to map an authorised target, identify high-value configuration and exposure failures, see exactly why each claim has its standing, remediate it, retest it and export an evidence packet, while the system makes escalation into harmful behaviour structurally difficult rather than merely discouraged.
