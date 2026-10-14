# A1A1 Economic Kernel — reconciliation against current Atlas (plan only)

Source of truth: GitHub draft PR #236, `docs/architecture/a1a1-economic-kernel-proposal.md` (read via the GitHub connector at `refs/pull/236/head`). This plan changes nothing, does not touch PR #234, and applies no migrations.

## 1. What already exists (evidence)

| Proposal need | Existing Atlas piece | Fit |
| --- | --- | --- |
| Append-only event chain | `system_events` (migration `20260609204010`, "single append-only system_events log"); emit triggers e.g. `emit_cost_event`, `emit_invoice_payment_event` | Reuse as the attribution/event link for every journal entry |
| Tamper-evident evidence | `src/witness/core/chain.ts`, `entry.ts`, `bundle.ts`, `protocol/hash.ts` | Reuse for optional checkpoint/Merkle proofs; no new crypto layer |
| Atlas-minted credentials (hashed) | `gateway_tokens` (migration `20260804234522`), `src/modules/gateway/lib/admin.functions.ts` (`issueGatewayToken`), `capability.ts` | These are Atlas access tokens, NOT provider credentials — must stay out of the economic ledger |
| Secret material / derivation | `src/modules/secrets/` (`root.server.ts`, `key-derivation.server.ts`, `resolver.server.ts`, `receipts.ts` with `containsSecretValue`) | Basis for the separate vault domain; receipts already prove no-plaintext |
| Provider usage & cost tracking | `cloud_usage_events`, `cloud_budget_settings` (migration `20260805034020`), `src/modules/cloud/lib/enforcement.server.ts`, `budget-source.server.ts` | Already "track provider cost separately from credits" — keep separate |
| Money-like records | `invoice_payments` (`20260805025842`), `cost_history` (`20260703164806`), MCP `record-invoice-payment` with reversals | HTC-scoped business money (AUD), not A1A1 credits — must not be reused as the credit journal |
| Policy / approval | `permissions`, `role_permissions`, `approval_requests` (`20260704085729`), `has_permission()` with `requires_approval` | Reuse for "signed approvals where required" |
| Tenancy | `organisations`, `in_active_org()`, tenancy tests in `src/modules/tenancy/__tests__/` | Reuse for account ownership + isolation |
| OAuth | MCP OAuth issuer (`src/lib/mcp/index.ts`), user-forwarded RLS client (`src/lib/mcp/supabase.ts`) | Inbound user auth only; no provider-OAuth vault exists |
| Idempotency/replay | Gateway event dedup (duplicate:true on replay), Codex content-hash dedup | Pattern to copy into journal idempotency keys |

## 2. Gaps

- No credit account, entitlement or double-entry journal table anywhere (no `ledger`/`journal`/`entitlement` schema found).
- No denomination/precision model, no balance-conservation check, no compensating-entry rule.
- No entitlement classes (promotional / earned / purchased / reserved).
- No provider-credential vault for per-tenant provider keys or OAuth refresh tokens; provider keys today are project-level managed secrets.
- No settlement adapter interface (correct — should stay dormant).
- No threat model / ADR / regulatory decision record for value features.

## 3. Security risks to design against

1. Confusing Atlas `gateway_tokens` (capability tokens) with value or with provider credentials — a leaked token must never move credits.
2. Reusing `invoice_payments`/`cost_history` (mutable-ish, HTC business tables) as a credit ledger would blend customer money with internal credits.
3. Journal mutability: must ship with no UPDATE/DELETE grants plus a trigger refusing them (as `codex_documents` does), otherwise "immutable" is convention only.
4. Service-role writes bypass RLS — conservation must be enforced in a database function/constraint, not app code.
5. Concurrent debits causing negative balances — needs row-level locking or serialisable balance checks.
6. AI/agent paths (MCP, Swarm, Council) reaching a credit-writing function — needs an explicit deny in the capability catalog.
7. Legal: anything transferable or redeemable needs Australian legal review first (proposal states this).

## 4. Phased plan — separate bounded GitHub PRs

Each phase: dry-run first, its own PR, nothing merged automatically.

- **PR A — ADR + threat model (docs only).** Invariants, ledger/vault/delegation separation, map of the existing pieces above, regulatory decision record ("not cleared"). Cheapest; unblocks everything.
- **PR B — Ledger contract (pure code + property tests, no DB).** `src/contracts/a1a1-ledger/v0`: integer minor units, denomination, entry/transaction shapes, idempotency key, conservation, compensating reversal, deterministic replay. Tests: conservation, replay, idempotency, concurrency simulation, reversal, no-negative.
- **PR C — Ledger schema (migration proposal, not applied).** Append-only journal + accounts, org-scoped RLS, explicit grants, no UPDATE/DELETE, balance-check function, event emission into `system_events`. Applied only after its own dry-run and approval.
- **PR D — Vault hardening (separate domain).** Extend `src/modules/secrets/` for per-tenant provider credentials: encrypted at rest, scopes, expiry, revocation, non-secret audit metadata, leak-regression tests. Explicitly no path from vault to ledger.
- **PR E — Internal nontransferable credit pilot.** Only after A–D; transparent user statement page; promotional/earned only.
- **Dormant:** settlement adapter interface, disabled by default; Witness-based checkpoint proofs optional.

## 5. Cost-conscious next action

Start with PR A only (documentation, near-zero cost), drafted against PR #236 on its own branch. Everything else waits for Jarrod's review of PR A.

## Technical notes

- Do not touch PR #234 or its branch.
- No new event store: journal events go through `system_events` / atlas-event/v1.
- New capability keys extend the existing permission catalog (per `docs/architecture/authority-capability-inspection-2026-10-05.md`); no roles deleted.
