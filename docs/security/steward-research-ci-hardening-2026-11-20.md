# Steward Research: CI evidence, coverage ratchet, and critical-path authority review

Status: investigation and implementation specification (no production permissions changed).
Evidence: GitHub Actions run 44719677201, job 136231930205 (20 Nov 2026); uploaded JUnit XML.

## Verified baseline
- Vitest 4.1.10 / V8: 52 suites, 802 tests, zero failures, zero errors, zero skips.
- JUnit contains stderr on 64 test cases, predominantly intentional freeze-latch invariant diagnostics; **do not** treat a green test alone as proof every stderr message is expected.
- Statements 397/456 (87.06%); branches 257/336 (76.48%); functions 69/78 (88.46%); lines 351/391 (89.76%).
- Coverage and test-results artifact uploaded (ID 14621151905). JUnit generation is verified; its contents are now independently inspected.
- Workflow warnings: Node 20 action compatibility, punycode deprecation, url.parse deprecation. Attribution to production runtime is **not** established.

## Implementation work, in order

### 1. Classify stderr without hiding genuine violations
- Inspect each of the 64 stderr-bearing test cases and trace diagnostic emitters. Maintain a versioned allowlist of *expected* invariant codes scoped to named negative-test assertions; never blanket-ignore stderr.
- Test that an unexpected invariant, unrecognized code, mismatched operation ID, or diagnostic in a successful-path test fails CI.
- Preserve full raw logs and attach a machine-readable summary with expected/unexpected counts and evidence references.

### 2. Enforce a real coverage ratchet
- Inspect existing workflow and coverage-summary script before editing. Establish baseline against protected main; never compare PR coverage to itself.
- Fail on regressions in statement, branch, function or line coverage, with explicit documented tolerance for instrumentation drift and reviewable baseline updates.
- Add targeted tests for uncovered security-relevant branches first (79 uncovered branch outcomes in this run). Categorize by refusal, DNS rebinding, redirect, timeout, abort race, audit and resource cleanup; do not chase percentage at the expense of risk.

### 3. Verify real network boundaries safely
- Add hermetic integration tests using isolated loopback/mock DNS infrastructure; no uncontrolled external target or metadata-service traffic.
- Cover redirect-to-private, resolution changes between validation and connection, TLS downgrade, abort mid-stream, timeout, partial evidence, teardown and concurrency.
- Assert refusal before network write, no post-freeze dial, one terminal reason, one attributable audit trail and no cross-operation state bleed.

### 4. Critical-path roles and dormant capabilities
- Inventory any hidden, dormant or unrequested engineering modes before removing or exposing them. Document owner, threat addressed, activation source, permissions, latency budget, deactivation and rollback.
- Default: dormant and non-authoritative. A deterministic critical-event signal may activate a narrowly scoped guard **without** human approval on the hot path, but only for bounded protective actions (refuse, abort, quarantine, record, alert). No automatic privilege escalation, external mutation, deployment, or irreversible actions.
- Use pre-authorized capabilities, short TTL, least privilege, replay-resistant activation receipt, append-only witness evidence and post-event human review. Fail closed if detection or policy is uncertain. Activation and teardown must be idempotent.
- Test false positives, false negatives, stale signals, concurrent activations, privilege boundaries and latency. Keep the emergency path independent of slow manual workflows.

### 5. Dependencies and reporting
- Inspect exact action versions and transitive dependencies. Upgrade Node-20-dependent actions when compatible; trace punycode and url.parse warnings to their actual package before touching application code.
- Publish per-file coverage, JUnit suite counts, artifact integrity and CI trend in the job summary. Report verified facts separately from simulation and unobserved production behaviour.

## Acceptance criteria
- All existing 802 tests remain passing; no skips silently added.
- New regression tests fail on unexpected diagnostics and coverage regression.
- Evidence-backed inventory of dormant capabilities and documented critical activation contract.
- CI validates new guard semantics and isolated network integration boundaries.
- No unreviewed runtime authority, secret access, external side effects, or production deployment.
- Independent green checks before squash merge; keep this work in a separate PR from existing feature work.
