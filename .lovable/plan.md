# Lovable as a registered, non-exclusive MTP route

Plan only. Nothing changes until approved. Existing skill work and the repository are left exactly as they are. PRs #234, #236 and #237 are not touched.

## Where things stand (checked)

- The skill "Atlas: Coherence-Gated Multi-Path Decision Matrix" is **not in this repository** (searched `.agents/skills/`, `.workspace/skills/` and the source code). This plan treats it as the parent document that is still being written. It **references** that skill and does not copy it. If any wording below conflicts with the skill, the skill wins.
- Active skill `system-architect`: the four ownership questions, the order "extend before you create", no parallel systems, and typed absence. These rules govern this plan, and the plan does not rewrite them.
- Existing pieces to reuse (no new transport, store or permission system):
  - Authority: the Gateway capability check `src/modules/gateway/lib/capability.ts` (`matchCapability`, `refuseMissingCapability`, `isProhibitedProposalKind`), the permission catalog (`has_permission`, `approval_requests`) and `src/modules/software/stewardship-transition.ts`, the trusted boundary that separates what a caller claims from the authority that has been verified.
  - Route registry: `src/contracts/product-federation/v0` and `src/modules/software/federation.ts`. Edge states are `declared | implemented | tested | degraded | unavailable | unknown`.
  - Events and receipts: `system_events` via `emitSystemEvent`, and the hand-off envelope `atlas-swarm-handoff/v1` over `atlas-event/v1`.
  - Drift: `github-watch.*`, `github-diagnostics.ts` and the dated reconciliation receipts.
  - Budgets: `cloud_usage_events`, `cloud_budget_settings` and `src/modules/cloud/enforcement.server.ts`.
  - Advisory review: `src/modules/council` (advisory only, never authorises).
  - Coherence: `src/modules/identity-coherence` (extend / delegate / hold).

## Ownership answers

- **Owns:** a declaration that each route (Lovable, GitHub/Copilot, other APIs, local runners) is a registered execution or review path. It does not own authority, events or budgets.
- **Knows:** the capability catalog, federation edge state, budget ceilings and drift history. It reads these and does not copy them.
- **Emits:** `mtp.route.dispatched`, `mtp.route.refused`, `mtp.candidate.produced`, `mtp.candidate.rejected` and `mtp.route.drift_observed`. All go into the existing `system_events`.
- **Relationships:** route to federation entry, candidate to the source commit or PR, receipt to the event id.

## Rules every route follows

1. **Same authority check on every route.** Every route passes through the same pure function, `evaluateRouteAuthority(request)`, which wraps the existing capability and permission checks. No route has its own shortcut. Lovable gets no extra rights for being where the work happens.
2. **Typed failure receipts.** Each refusal or failure records one of these causes: `authority_denied`, `approval_required`, `budget_exceeded`, `route_unavailable`, `route_unknown`, `candidate_incompatible`, `drift_detected`, `execution_failed` or `timeout`. A missing result is never left silent.
3. **Drift history.** Each candidate records the base commit it started from. Before review, it is compared with the current base, and any difference is logged as an event rather than overwritten.
4. **Candidate compatibility.** Candidates from different routes are compared on the same base, the same touched-file set and the same contract versions. Candidates that are incompatible are kept, not discarded, and are marked as incompatible.
5. **Budgets.** Each route has a ceiling that is checked against the existing cloud budget enforcement before anything is dispatched. If the budget is unknown, the route refuses to run.
6. **Reversible parallel work.** Each route works only on its own branch or sandbox. Nothing merges, publishes or migrates automatically. Choosing a candidate needs Jarrod's explicit decision, using the existing approval flow.
7. **Never:** a route that grants authority because it is connected, automatic deployment, a second event store, or Council acting as an authoriser.

## Integration points

```text
request -> evaluateRouteAuthority (Gateway caps + permission catalog + StewardshipTransition)
        -> budget gate (cloud enforcement)
        -> route adapter (lovable | github_copilot | api | local_runner)  [declared edge state]
        -> candidate {base_sha, files, contract_versions, receipt}
        -> compatibility + drift check -> human approval -> (separate, dry-run-first) merge
```

## Tests

- **Parity:** the same request on all four route kinds gives the same authority decision, and none of them bypasses the check.
- **Negative:** missing capability, a prohibited proposal kind or an unknown budget each produce a typed refusal and change nothing.
- **Idempotency:** dispatching the same request twice produces one candidate and one receipt.
- **Drift:** a moved base records `drift_detected`, and the candidate is kept.
- **Compatibility:** candidates that conflict are both kept and marked as incompatible.
- **No auto-deploy:** no code path from a candidate reaches publish, merge or migration without an approval record.
- **Skill boundary:** `skill-diagnostics` confirms that `system-architect` still triggers and is unchanged.

## Reviewable PR plan (separate, each dry-run first)

- **PR 1 — docs only:** an ADR for MTP routes that links the parent skill, plus the receipt taxonomy. Near-zero cost.
- **PR 2 — pure contract:** `src/contracts/mtp-route/v1` (route declaration, request, candidate, typed receipt) and `evaluateRouteAuthority`, with the parity and negative tests. No database.
- **PR 3 — registry wiring:** declare the four routes as federation entries with honest edge states (Lovable `implemented`, others `declared` or `unknown`). Events go through `system_events`, and the drift and compatibility checks are added.
- **PR 4 — budget gate:** connect to the existing cloud enforcement. Proposal only; any database change gets its own check-first run.
- **Deferred:** real adapters for Copilot, outside APIs and local runners. Each one waits until its host and credentials exist, and until then it stays a typed blocked route.

## Open questions

- Where the parent skill lives and its exact name, so that PR 1 can link to it rather than copy it.
- Whether "MTP" means multi-path, or is a separate term that the skill defines.
