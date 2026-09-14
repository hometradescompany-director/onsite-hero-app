# Diamond Shield Hardening Receipt — v1.1

**Date:** 2026-08-31  
**Issue:** #5 — Diamond Shield Agent 3: remediation, retest, evidence and operator clarity  
**Agent:** Copilot Coding Agent

---

## Files changed

| File | Change |
|---|---|
| `src/modules/diamond/types.ts` | Added `RetestRecord` type (outcome pass/fail/inconclusive, retestRunId, retestAt, observation, notes). Added `expectedEvidence` and `absenceSemantics` required fields to `ProbeDefinition`. Extended `DiamondFinding` with optional `retests?: RetestRecord[]`. |
| `src/modules/diamond/lib/findings.ts` | Extended `canTransition` opts to accept `retestRecord?: RetestRecord`; a failed or inconclusive retest now blocks `verified_fixed` with a typed refusal and preserves the evidence record. Added `permittedNextStandings()` for operator-UI rendering. |
| `src/modules/diamond/lib/probes.ts` | Added `expectedEvidence` and `absenceSemantics` to all 15 probe definitions. Added `validateProbeCompleteness()` — unknown probe IDs are flagged as unregistered and fail closed. |
| `src/modules/diamond/lib/executor.ts` | Fixed unknown-probe handling: `if (!probe) continue` → emit an `inconclusive` result with `absenceKind: "unknown"` so no probe is silently dropped. |
| `src/modules/diamond/lib/report.ts` | Extended `ReportRunDetail.findings` with `retests[]`. Added `renderRunFindings()` that renders finding standing, remediation text, and all retest records (including failed/inconclusive) with standing CSS classes. Added CSS for standing badges and retest outcome colours. |
| `src/routes/_app.more.diamond.operator.tsx` | Added **Registered scope** panel (per-target: label, enabled, authority/expiry, include/exclude hosts). Added **Request envelope (defaults)** panel. Updated **Recent runs** cards to show abort reason inline and tier. |
| `src/modules/diamond/index.ts` | Exported `validateProbeCompleteness` and `permittedNextStandings`. |
| `src/modules/diamond/__tests__/hardening.test.ts` | 18 new regression tests covering: unknown probe fail-closed, probe completeness validation, invalid standing transitions, retest evidence rules (pass/fail/inconclusive records), post-abort action refusal, report provenance integrity (all outcome states), and categorical refusal preservation. |

---

## Tests run

```
npm test src/modules/diamond

 ✓ guardian.test.ts  (49 tests)
 ✓ hardening.test.ts (18 tests) ← new
 ✓ roles.test.ts     ( 9 tests)
 ✓ run-diff.test.ts  ( 6 tests)
 ✓ approvals.test.ts ( 7 tests)

 Total: 89 tests, 5 files — all passed
```

---

## What changed

- **Finding lifecycle** — `canTransition` is now strict about retest evidence type: a `RetestRecord` with outcome `"fail"` or `"inconclusive"` preserves the evidence but refuses the transition to `verified_fixed`. The finding stays at `"remediated"` until a passing retest is recorded.
- **Probe completeness** — Every probe now declares `expectedEvidence` and `absenceSemantics`. `validateProbeCompleteness()` enforces this and flags unregistered IDs.
- **Unknown probes fail closed** — An unrecognised probe ID now emits an `inconclusive` result rather than silently disappearing from the output.
- **Report provenance** — `ReportRunDetail` findings carry full retest history. The HTML export renders standing badges, remediation guidance and per-retest evidence (including failed ones).
- **Operator console** — Shows registered scope (hosts, authority, expiry, enabled state) and the request envelope defaults before any action is taken. Abort reason is visible inline on run cards. Tier is shown per run.

---

## What stayed impossible

- Active exploitation and destructive tiers remain categorically refused at every approval level.
- All 12 forbidden capabilities remain unconditionally blocked (no approval lifts them).
- Abort remains ungated and propagates immediately.
- No response bodies are read or stored.
- Discovery never widens scope; registered origins only.

---

## Residual risks

- **Retest evidence persistence** — `DiamondFinding.retests[]` is a type-level field; whether it is written to / read from the database depends on the `retestDiamondFinding` server function (not changed here). The type and lifecycle logic are correct; the persistence path should be verified separately.
- **Operator console finding standing** — Finding standing and retest state are visible in the run-detail page (`/more/diamond/runs/$runId`). The operator console links to these pages but does not inline aggregate finding state across all runs (would require a new server query).

---

## Deliberate deferrals

- Authenticated probing remains deferred (no credential-handling code added).
- Wildcard scope compatibility kept as-is; no new wildcard support added.
- No new network-facing capability added.
