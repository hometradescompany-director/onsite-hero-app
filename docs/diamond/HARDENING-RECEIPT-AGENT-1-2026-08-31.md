# Diamond Shield Hardening Receipt — Agent 1
Date: 2026-08-31
Request: SHIELD-HARDENING-REQUEST-v1.1.md §Hardening targets 1–3, 8

## Scope completed

Authority binding on every consequential approval:
- **run**: `TierApproval.runId` checked against `DiamondActionInput.runId`; mismatch = refusal.
- **target**: `TierApproval.targetId` checked against `input.target.id`; mismatch = refusal.
- **tier**: existing check preserved (approval.tier must equal input.tier).
- **operator**: existing check preserved (approval.approvedByUserId must equal actors.operatorUserId).
- **issue time / expiry**: `TierApproval.expiresAt` (new required field) validated; expired or future-dated = refusal.
- **malformed timestamps**: `Date.parse` returning NaN on either `approvedAt` or `expiresAt` = refusal (fails closed).
- **null-target widening**: approval with empty `targetId` = refusal; `activeApproval()` in approvals.ts now requires a non-null `target_id` row.

## Files changed

| File | Change |
|------|--------|
| `src/modules/diamond/types.ts` | Added `targetId: string` and `expiresAt: string` to `TierApproval`; added `runId?: string` to `DiamondActionInput` |
| `src/modules/diamond/lib/guardian.ts` | Replaced approval block with full binding checks (run, target, null-target, future-dated, expired, malformed timestamps) |
| `src/modules/diamond/lib/approvals.ts` | `toTierApproval` emits `targetId` and `expiresAt`; `activeApproval` refuses null `target_id` rows |
| `src/modules/diamond/__tests__/guardian.test.ts` | Updated 4 existing approval fixtures; added `TierApproval` import and `approval()` helper; added authority-binding regression suite (9 tests) |
| `src/modules/diamond/__tests__/approvals.test.ts` | Added null-target widening regression (2 assertions) |

## Tests run

```
vitest run src/modules/diamond
81 tests passed (0 failed)
```

New regression suite: **Diamond guardian — authority-binding regression suite** (9 tests):
- permits a correctly bound approval
- refuses replayed approval: run mismatch
- refuses approval bound to a different target
- refuses approval with no target binding (null-target widening)
- refuses future-dated approval
- refuses stale (already-expired) approval
- refuses malformed issue timestamp — fails closed
- refuses malformed expiry timestamp — fails closed
- refuses approval granted to a different operator (operator mismatch)

## What stayed impossible

- `active_exploit` and `destructive` tiers remain categorically refused by this build.
- All `FORBIDDEN_CAPABILITIES` (persistence, credential theft, exfiltration, etc.) remain categorically refused.
- Abort remains unconditional and may never be gated.
- `MAX_PERMITTED_TIER = "simulated_exploit"` is unchanged; raising it is a constitutional change, not a setting.
- No offensive capability, credential handling, crawling, lateral movement, or scope expansion was added.

## Deferred

- **Single-use consumed state** at evaluation time: `consumed_at` is already recorded in `ApprovalRow`; enforcement in `evaluateDiamondAction` requires the guardian to receive a live DB row rather than the already-hydrated `TierApproval` token. Deferred to a server-layer hardening pass where the approval is fetched and marked consumed atomically.
- Redirect / URL-normalisation hardening (request §4), authenticated probing deferral (§5) and full probe-declaration enforcement (§6) are outside this agent's scope.

## Residual risks

- Replay within the same run: if a caller passes the same `TierApproval` object to multiple `evaluateDiamondAction` calls within one run, the in-memory checks all pass because single-use consumed state requires a persistent write. Mitigated by server-layer enforcement (see Deferred).
- `DiamondActionInput.runId` is optional for backward compatibility; callers that omit it do not benefit from run-binding. All direct test callers now supply it; the server call-site should be updated in the same server-layer pass.
