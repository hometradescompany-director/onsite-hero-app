# Private evidence register — 2026-09-15

Purpose: retain exact source states across the current Atlas/Endless work without promoting source presence into passing status.

| Source | Exact state | Standing retained here |
| --- | --- | --- |
| Atlas GitHub sync | `6b8f903188d55e159da7203028791eb76ea7ed17` | Campaign 1 tenancy + identity-integrity sync from Lovable HEAD `ac40663`; retained CI in this PR re-runs the exact commit rather than inferring from source presence. |
| Lovable Atlas | `ac406637` | External source identity named by the sync report; not independently queried by this GitHub-only pass. |
| Atlas PRs 16-20 | PR #16 Temporal Contract; #17 Capability/Implementation Bindings; #18 Customer Identity Reconciliation; #19 Interaction Capture; #20 Witnessed Transition Envelope | All remain independent plan-only branches at inspection time. Each changed exactly one implementation-brief document and therefore carries no implementation evidence yet. |
| HomeFlow | `cb41a82b47b95ffe243e6457e61ead17e9dbbbec` | Published HomeFlow codebase from Lovable. Contract-suite workflow is added in a separate HomeFlow PR; no passing result is inferred until Actions completes. |
| Diamond | `a6e0cf0acde1264d694e59acd88560e65b489226` | Current standalone Diamond head inspected. |
| Diamond Phase 1 | `fb3a6d80d1550c75aefd9ae5f55cdf13b7569c1a` | Phase 1 authority-core lineage retained separately from later documentation commits. |
| Skills Foundry | `dc18f6b89ba5edac21c42766d0332a695a49f07f` | Causality Gundam merge head; plugin metadata identifies version `0.2.0`. Retained validation workflow is added separately and must supply its own run evidence. |

## Cross-PR rule

PRs #16-20 stay open and independent. Before merge, each lane needs implementation, focused tests, typed-boundary review and a cross-PR reconciliation pass. A one-file brief is a plan, not proof of implementation.

## Evidence rule

Every future result attached to this register must carry repository, exact commit SHA, workflow/run URL or equivalent source locator, command or query, actor/runner identity where available, result, and any artifact hash/locator. Unknown or unavailable evidence remains typed as such rather than being filled from expectation.
