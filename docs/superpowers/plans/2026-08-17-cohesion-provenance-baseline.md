# Cohesion and Provenance Baseline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish a deterministic, append-only cohesion/provenance baseline covering the live migration corpus, standing doctrinal inquiries, critical audit findings, doctrine references, and Git evidence without enabling product functionality or rewriting history.

**Architecture:** Authoritative JSON records live under `mem/`; a pure Node validator reads those records plus the live migration directory and fails closed on coverage, schema, reference, standing, and constitutional-boundary violations. A deterministic generator creates a derived Markdown dashboard. Vitest exercises validator behavior before the records and scripts are accepted.

**Tech Stack:** Node.js ES modules, Vitest 4, JSON, Markdown, GitHub Actions.

## Global Constraints

- Inventory every migration present in `supabase/migrations/`; derive the live count dynamically. The audit observed 57 and the implementation branch currently contains 63.
- Never rename, rewrite, delete, or comment-edit historical migrations.
- Preserve Git facts separately from Atlas interpretations.
- Evidence standings are exactly `confirmed`, `corroborated_inference`, `tentative_inference`, and `unresolved`.
- Tentative provenance is open debt; governed doctrinal uncertainty is not debt.
- Standing inquiries may remain unresolved indefinitely; no resolution quota or closure score.
- Keep Atlas and HomeFlow separate; do not enable synchronisation, create/install tokens, approve claims, or declare “Hello, World.”
- Keep Conversation-as-Graph and Subscription/Interest incubating.
- Preserve both ladders distinctly; the seven-layer progression remains corroborated pending source recovery.
- Disable/supersede before removal; never drop the developmental chain.
- Do not create a separate `atlas-architecture` repository.
- Do not add a database, service, runtime feature, dependency, or migration.

---

### Task 1: Pure baseline validator contract

**Files:**
- Create: `scripts/cohesion/validate.mjs`
- Create: `scripts/cohesion/validate.test.ts`

**Interfaces:**
- Produces: `validateBaseline({ rootDir, inventory, contradictions, findings, records }): ValidationResult`
- Produces: `ValidationResult = { ok: boolean, errors: ValidationIssue[], metrics: BaselineMetrics }`
- Produces CLI: `node scripts/cohesion/validate.mjs [--json]`

- [ ] **Step 1: Write failing tests for migration coverage and duplicate IDs**

Tests create temporary fixture roots and prove missing inventory entries, extra entries, and duplicate IDs fail.

- [ ] **Step 2: Run the focused tests and verify RED**

Run: `npx vitest run scripts/cohesion/validate.test.ts`  
Expected: FAIL because `validate.mjs` does not exist.

- [ ] **Step 3: Implement minimal schemas and migration coverage**

Validate required top-level versions, exact evidence standings, unique IDs, exact one-to-one correspondence between `supabase/migrations/*.sql` and inventory entries, and inventory `git_blob_sha` shape.

- [ ] **Step 4: Add failing constitutional-boundary tests**

Tests prove failure when:
- a standing inquiry is counted as debt;
- a resolved inquiry lacks evidence;
- a governed inquiry lacks boundary or next regeneration test;
- dashboard metrics reward resolution count;
- Conversation-as-Graph is marked ratified/implemented;
- release state enables sync, contains an operational token, approves knowledge claims, or claims Hello World.

- [ ] **Step 5: Implement the constitutional validations**

Return deterministic error codes and metrics including `uninventoried_migrations`, `unclassified_contradictions`, `uncovered_contradictions`, `ungoverned_contradictions`, `governed_unresolved`, and provenance debt by standing.

- [ ] **Step 6: Run focused tests and verify GREEN**

Run: `npx vitest run scripts/cohesion/validate.test.ts`  
Expected: PASS.

- [ ] **Step 7: Commit**

Commit: `test: define cohesion baseline validator contract`

### Task 2: Complete migration inventory

**Files:**
- Create: `mem/migrations/inventory.json`
- Modify: `scripts/cohesion/validate.test.ts`

**Interfaces:**
- Produces: `atlas-migration-inventory/v1`
- Each entry: `id`, `path`, `git_blob_sha`, `timestamp`, `purpose`, `objects`, `doctrine_refs`, `record_refs`, `contradiction_refs`, `evidence_standing`, `evidence`, `absence_kind`, `open_debt`

- [ ] **Step 1: Add failing repository-corpus test**

Load the real `supabase/migrations/` directory and assert the live count equals inventory length and every exact path appears once.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run scripts/cohesion/validate.test.ts`  
Expected: FAIL because inventory is absent.

- [ ] **Step 3: Reconstruct all migration entries**

For every migration:
- preserve exact path and Git blob SHA;
- derive timestamp from filename;
- inspect SQL for created/altered/dropped tables, functions, policies, triggers, grants, enums, and indexes;
- state purpose conservatively;
- link doctrine/records only when evidenced;
- mark tentative links as debt and insufficient links unresolved;
- use explicit absence kinds rather than guesses.

- [ ] **Step 4: Verify full coverage**

Run: `node scripts/cohesion/validate.mjs --json`  
Expected at this stage: migration coverage errors equal zero; later-ledger errors may remain.

- [ ] **Step 5: Commit**

Commit: `docs: inventory complete migration history`

### Task 3: Standing inquiry ledger and preserved ladders

**Files:**
- Create: `mem/doctrine/contradiction-ledger.json`
- Create: `mem/changes/ACR-2026-0001-baseline.json`
- Modify: `mem/index.md`
- Modify: `scripts/cohesion/validate.test.ts`

**Interfaces:**
- Produces: `atlas-contradiction-ledger/v1`
- Produces seven stable IDs with status `standing_inquiry`, `governed_unresolved`, or `resolved_by_evidence`
- Produces baseline cohesion record `ACR-2026-0001`

- [ ] **Step 1: Add failing tests for seven standing inquiries and ladder separation**

Assert exact seven IDs, non-debt standing, Five-Gate next tests, Conversation-as-Graph incubation, and distinct ladder strings.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run scripts/cohesion/validate.test.ts`  
Expected: FAIL because ledger and record are absent.

- [ ] **Step 3: Author ledger and baseline record**

Record affected doctrine/code/migrations, boundaries, owners, evidence, prior reviews, and next evidentiary/regeneration tests. Preserve:
- `Identity → Registry → Events → Relationships → Communication → Stewardship → Emergence` as `corroborated_inference`, originating exchange `not_locatable`;
- `Event → Relationship → Pattern → Knowledge → Intelligence → Wisdom` separately;
- event-to-event relationship continuity;
- Five-Gate Gauntlet;
- Conversation-as-Graph and Subscription/Interest incubation.

- [ ] **Step 4: Link records from `mem/index.md` without rewriting doctrine**

Add navigation entries only; do not alter existing doctrinal standing.

- [ ] **Step 5: Verify GREEN**

Run: `npx vitest run scripts/cohesion/validate.test.ts`  
Expected: PASS for ledger and constitutional tests.

- [ ] **Step 6: Commit**

Commit: `docs: govern standing inquiries without forcing closure`

### Task 4: Critical finding disposition ledger

**Files:**
- Create: `mem/changes/critical-findings.json`
- Modify: `scripts/cohesion/validate.test.ts`

**Interfaces:**
- Produces: `atlas-critical-findings/v1`
- Dispositions: `fixed`, `already_fixed`, `governed_debt`, `downgraded_with_reason`, `not_reproducible`

- [ ] **Step 1: Add failing tests for finding evidence**

A fixed/already-fixed finding must name verification evidence and exact commit/reference; critical unresolved findings cannot be silently downgraded.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run scripts/cohesion/validate.test.ts`  
Expected: FAIL because findings ledger is absent.

- [ ] **Step 3: Disposition every architectural audit finding**

Cover sections 3.1–3.8 of `docs/atlas-git-cohesion-audit.md`, preserving original severity, reproduction state, residual risk, and repair/governance links.

- [ ] **Step 4: Record PR #4 critical repairs conservatively**

Record the trigger, RLS, grants, relationship-upsert, and UUID/enum validation findings. Mark `already_fixed` only where commit `8ba4111` and repository evidence directly support the claim; otherwise use governed debt/unresolved evidence.

- [ ] **Step 5: Verify GREEN**

Run: `npx vitest run scripts/cohesion/validate.test.ts`  
Expected: PASS.

- [ ] **Step 6: Commit**

Commit: `docs: disposition critical cohesion findings`

### Task 5: Deterministic dashboard and CI gate

**Files:**
- Create: `scripts/cohesion/dashboard.mjs`
- Create: `scripts/cohesion/dashboard.test.ts`
- Create: `docs/cohesion-baseline-dashboard.md` (generated)
- Create: `.github/workflows/cohesion-baseline.yml`
- Modify: `package.json`

**Interfaces:**
- Produces: `renderDashboard(ValidationResult): string`
- Adds scripts: `test:cohesion`, `cohesion:validate`, `cohesion:dashboard`

- [ ] **Step 1: Write failing deterministic rendering tests**

Assert stable ordering, explicit “derived projection” label, live migration count, standing/debt separation, release-boundary state, and baseline evidence limitations.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run scripts/cohesion/dashboard.test.ts`  
Expected: FAIL because generator does not exist.

- [ ] **Step 3: Implement minimal generator**

Render only validated metrics and links. Do not infer missing relationships.

- [ ] **Step 4: Add package commands and CI workflow**

CI runs focused cohesion tests, validator, dashboard regeneration, and fails on a dirty generated dashboard.

- [ ] **Step 5: Generate dashboard and verify GREEN**

Run:
- `npm run test:cohesion`
- `npm run cohesion:validate`
- `npm run cohesion:dashboard`
- `git diff --exit-code -- docs/cohesion-baseline-dashboard.md`

Expected: all exit zero.

- [ ] **Step 6: Commit**

Commit: `ci: enforce cohesion provenance baseline`

### Task 6: Baseline attestation and full verification

**Files:**
- Create: `mem/changes/BASELINE-2026-08-17.md`
- Modify: `docs/atlas-git-cohesion-audit.md`
- Modify: `mem/changes/ACR-2026-0001-baseline.json`

**Interfaces:**
- Produces append-only attestation of exact branch/commit, verification commands, limitations, debt counts, and no-drop/release-boundary assertions.

- [ ] **Step 1: Run the complete available verification suite**

Run:
- `npm run test:cohesion`
- `npm test`
- `npm run lint`
- `npm run build`
- `npm run cohesion:validate`
- `npm run cohesion:dashboard`
- `git diff --exit-code -- docs/cohesion-baseline-dashboard.md`

- [ ] **Step 2: Record actual results, never expected results**

The attestation states exact command outcomes and any access limitation. It does not claim local Supabase integration testing unless actually executed.

- [ ] **Step 3: Append audit dispositions**

Do not rewrite original findings; append a closure/disposition section linking authoritative ledgers and residual debt.

- [ ] **Step 4: Record baseline commit relationship**

Update the cohesion record with the final implementation commit through a follow-up append-only attestation. Never amend or force-push prior commits.

- [ ] **Step 5: Re-run validator and targeted tests**

Expected: zero uninventoried migrations; zero unclassified/uncovered/ungoverned detected contradictions; governed unresolved may remain nonzero; tentative/unresolved provenance debt remains visible.

- [ ] **Step 6: Commit**

Commit: `chore: attest cohesion provenance baseline`
