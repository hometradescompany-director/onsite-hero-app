# Diamond Witness validation plan

**Goal:** Extend and review PR #246's bounded evidence tests while preserving its draft status and lack of runtime authority.

**Spec:** `docs/integration/diamond-witness-evidence-2026-11-04.md` and the owner's approved five recommendations in this session.

**Architecture:** Exercise existing `Recorder`, `MemoryStore` and `verifyChain` in tests, then pass their real reports into the unchanged `projectWitnessVerification` function. Keep report inconsistency tests separate from cryptographic verification tests.

**Tech stack:** TypeScript, Witness Web Crypto, Vitest and Bun. No new repository dependencies.

## Constraints

- Do not change Witness storage, production projection behavior, permissions, runtime callers, workflows or deployments.
- Keep #246 draft; do not merge it or reopen #212.
- Use the existing continuity matrix and security audit as owners of broader follow-up work.
- Distinguish fixture checks, observed local execution, CI execution and runtime proof.
- A verified chain grants no approval, authorisation, factual truth or continuity claim.

## Task 1: Strengthen the existing test suite

- [x] Establish the existing five-test baseline from pinned head `ce7b415718453b4b6fa2499f5482a5559baaa210`.
- [x] Add real verifier-to-projection cases: signed chain, empty chain, edited payload, removed middle entry, invalid signature, unknown device and typed signature absence.
- [x] Add report inconsistency cases: negative, fractional, unsafe and nonfinite counters; signature count beyond entry count; invalid timestamp; missing/contradictory head hash; both intact/findings contradictions.
- [x] Check evidence projection does not mutate the report or ledger or produce Diamond approval fields.
- [x] Run focused Vitest and original Witness suites; prove representative tests fail against temporary mutations and restore the original source.

## Task 2: Validate and review the resulting commit

- [x] Obtain a fresh independent review of the original projection, expanded tests and trust boundary.
- [ ] Run the requested focused command; obtain whole-repository `bun run typecheck` evidence through existing PR CI if a full local authenticated checkout is unavailable.
- [ ] Record exact commit SHAs, commands, outcomes and coverage limitations in the integration document and PR.
- [x] Preserve separate gates for #185 conformance receipts, #212 audit follow-ups, trusted verification, identity/tenant binding, revocation, rollback and Diamond contract reconciliation.

## Review focus

- Reject evidence when actual verifier findings are present, including when every signature was checked.
- Ensure unknown devices and unsigned evidence are not confused with a valid device signature.
- Ensure malformed counters cannot be promoted merely because they compare equal.
- Preserve input custody and append-only state through projection.
- Do not describe a structurally consistent report as authenticated or a valid prefix as rollback proof.

## Execution environment

Direct local Git authentication is unavailable. The GitHub connection supplies pinned files; their Git blob hashes are checked before use. The disposable local snapshot contains the focused dependency closure, not a full Atlas checkout. Local execution will be labelled accordingly, and full repository checks will be read from the existing PR workflow rather than inferred from the snapshot.
