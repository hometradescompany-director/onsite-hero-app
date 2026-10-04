# Five-part pass: dry-runs, steward reads, MCP manifest, Swarm hand-off, checkpoint branch

Order follows risk: zero-write work first, then the narrow security change, then anything that crosses into push territory (gated by dry-run).

## 1. Fixture books: parse + dry-run (zero writes)
- Parse the three uploaded Word books (TestBrush painters, TestFlow plumbers, TestBuilt maintenance) into the existing fixture format (`synthetic: true`, one fixture id per company).
- Save the parsed payloads as project fixtures next to the existing tenancy fixtures.
- Run each through the existing dry-run path (same validation, ledger checks and natural-key matching as the real import, no writes).
- Report per book: would-insert / would-adopt / skip / stale mappings / needs-reconcile / typed absences. TestBrush is expected to surface the 42 known duplicate pairs as adopt-or-reconcile decisions.
- Live load stays unauthorised until you approve the reports.

## 2. Steward reference tables: restrict reads
Today all three tables (observation kinds, oath versions, thresholds) are readable by any signed-in user. They are shared settings with no per-user owner column, so "owner-scoped" here means: readable only by users holding the `owner` or `admin` role (same rule that already governs writes).
- New migration: drop the three "readable by authenticated" policies; reads fall under the existing admin/owner policies.
- Risk found: the steward induction flow reads these tables. Before the migration, check whether induction runs as an ordinary user; if so, move those reads into the server function using an admin-verified path, or the induction screen breaks for non-owners.
- Re-run the security scan and mark the three findings resolved.

## 3. MCP manifest
- `.lovable/mcp/manifest.json` already exists (about 55 KB) and the new contract test confirms it matches all 29 registered tools in order.
- Action: regenerate it from the exported tool list via a small script so it is produced from code, not hand-kept, and confirm the contract test still passes. If you meant uploading it somewhere external (e.g. a plugin registry), that target needs naming; nothing will be published otherwise.

## 4. Atlas to Swarm pass-through (smallest complete loop)
Existing seam: Swarm is declared with `SwarmAtlasFederation/v1`, read-only `authority.swarm.residence`, and inbound events through the gateway's `atlas-event/v1` ingest with deterministic dedup.
- Outbound: an admin-only server function that builds a `atlas-event/v1` envelope (`atlas.work.requested`, opaque subject ref, no PII), records it on the event spine, and posts it to a configured Swarm endpoint. Fails closed (typed absence) when no endpoint/secret is set.
- Inbound: Swarm returns `swarm.work.result` through the existing gateway ingest, carrying the original event id as correlation; Atlas links result to request as attributable evidence.
- Federation declaration: add the outbound edge as `declared`, promoted to `implemented` only after a real round trip; no new authority granted to Swarm.
- Needs from you: the Swarm endpoint URL and a shared secret (stored as backend secrets). Without them the loop ships tested against fixtures and stays `declared`.

## 5. Reconciliation checkpoint on a branch
- Run the mandatory dry-run first: compare this project against GitHub `main`, list files/commits ahead/behind, and report before anything is pushed.
- After your approval, push the checkpoint to a new branch (e.g. `lovable/checkpoint-2026-10-05`) through the existing mirror-push script, never to `main`, no force push, no merge, no PR revival (#24 stays closed, #28/#34 untouched).

## Validation
Focused tests per area (tenancy, MCP catalog contract, gateway event ingest, federation registry), full typecheck, security scan.

## Stop points needing your decision
1. Approve live fixture loads after reading the dry-run reports.
2. Swarm endpoint URL and secret.
3. Approve the branch push after its dry-run report.
