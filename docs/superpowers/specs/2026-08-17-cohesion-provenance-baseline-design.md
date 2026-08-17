# Cohesion and Provenance Baseline Design

**Date:** 2026-08-17  
**Status:** approved design  
**Branch:** `copilot/audit-atlas-git-cohesion-layer`  
**Governing audit:** `docs/atlas-git-cohesion-audit.md`

## 1. Mission

Finish the cohesion/provenance audit, resolve genuinely critical findings, close every detected contradiction into either an evidenced resolution or an explicitly governed unresolved state, make migrations, doctrine, pull requests, and Git history traceable to one another, and establish a clean, defensible baseline.

This sprint is an audit-and-repair sprint, not a feature build.

## 2. Baseline Meaning

The baseline does not claim that undiscovered contradictions cannot exist. It establishes these measurable invariants:

- every detected contradiction is classified;
- every detected contradiction is either resolved or governed;
- no detected contradiction lacks a stable identity, status, evidence standing, affected-surface map, boundary, and next evidentiary or regeneration test;
- every historical migration is inventoried;
- every asserted link between a migration, doctrine entry, pull request, or commit declares its evidence standing;
- tentative provenance links remain open provenance debt and do not count as mapped truth;
- governed doctrinal uncertainty is a healthy constitutional state, not provenance debt, implementation debt, or a failed baseline;
- Git facts and Atlas interpretations remain distinct;
- historical Git and migration evidence is preserved rather than rewritten.

The compiled dashboard target is:

- `unclassified_contradictions = 0`
- `uncovered_contradictions = 0`
- `ungoverned_contradictions = 0`
- `uninventoried_migrations = 0`

It separately reports standing inquiries, governed-unresolved contradictions, resolved-by-evidence contradictions, tentative provenance links, unresolved provenance links, and unknown counts. It never presents “undiscovered contradictions = 0” as a fact, and it never treats a higher resolved count as a better constitutional outcome.

## 3. Scope

### Included

1. Complete the architectural audit and convert each actionable finding into a disposition.
2. Inventory every historical migration discovered at baseline time without renaming or rewriting it. The governing audit observed 57 migrations; the implementation branch currently contains 63. The validator derives the live corpus rather than trusting either hard-coded count.
3. Reconstruct links among migrations, doctrine, Git commits, and pull requests using repository evidence.
4. Establish a versioned cohesion-record schema and stable IDs.
5. Create a contradiction ledger covering all seven standing doctrinal inquiries and any additional contradictions detected during reconstruction, without converting continuing inquiry into debt or a closure target.
6. Resolve critical implementation findings that remain present.
7. Record already-resolved critical findings, including the fixes associated with commit `8ba4111`, without duplicating them.
8. Add validation that detects missing records, broken references, invalid standings, uncovered contradictions, and uninventoried migrations.
9. Produce a derived dashboard/index from authoritative records.
10. Mark the exact baseline commit and record how it was verified.

### Excluded

- new product features;
- forced doctrinal answers unsupported by evidence;
- resolution quotas, deadlines, success scores, or incentives based on how many standing inquiries are closed;
- renaming historical migrations;
- rewriting, squashing, or force-pushing evidentiary history;
- treating generated indexes as authoritative;
- treating tentative inferences as mapped truth;
- filling missing provenance with AI-generated narrative;
- broad schema refactors unrelated to critical findings.

## 4. Release Boundary and Non-Promotion Invariants

This audit may verify what exists; it may not change the release posture merely to produce a cleaner result.

1. **Separate repositories remain separate.** Atlas and HomeFlow are not merged. Atlas does not consume HomeFlow. HomeFlow may call Atlas only across the existing governed boundary. References to HomeFlow remain external references.
2. **Verification must not activate synchronisation.** Receiver, gateway, contract, and integration tests may run with controlled test fixtures, but this sprint does not enable live Atlas↔HomeFlow synchronisation.
3. **No operational credential is created or installed.** The sprint must not create, recover, rotate, or install an active HomeFlow gateway token. Any test credential must be ephemeral, non-production, and incapable of enabling the live consumer.
4. **Knowledge absence remains evidence.** `atlas-knowledge/v1` having zero approved claims is a valid observed state. No claim may be approved, promoted, or fabricated merely to make a test pass or make the system appear operational.
5. **Implementation states remain distinct.** Every capability assessment distinguishes at least `implemented`, `enabled`, `exercised`, and `production_verified`. One state must never imply another.
6. **Legacy surfaces gain no doctrinal authority through inventory.** Staff CRM screens (`_app.*`), the customer portal, and other product-layer legacy may be inventoried and traced, but inclusion does not promote them into Atlas doctrine or the current orchestration boundary.
7. **Seed-only systems remain seed-only.** Saint Nick distribution, proposition-scoring expansion, specialist or societal hubs, the Mythic Senate, and Diamond must not be described, indexed, tested, or counted as implemented capabilities. Their preserved records remain candidate, deferred, or seed material according to their existing standing.
8. **The baseline is not the release event.** Completing this audit does not itself constitute Atlas saying “Hello, World.” Crossing that boundary requires a separate, explicitly authorised, evidenced release event after a verified receiver exists.
9. **No new architecture is introduced to satisfy the audit.** Only the minimum record schema, validators, indexes, and repairs necessary for truthfulness and traceability are permitted.

Any proposed repair that would violate an invariant above must stop and enter the contradiction ledger rather than proceed.

## 5. Authority Model

| Layer | Authority | Rule |
|---|---|---|
| Git commit metadata and diffs | Repository fact | Immutable; never rewritten for this sprint |
| Historical migration files | Executed/intended schema evidence | Preserve filename and content; annotate externally |
| Doctrine in `mem/` | Governing decision record | Amend only through its existing provenance rules |
| Cohesion records | Atlas interpretation of relationships among facts | Append-only; supersede, never delete |
| Contradiction ledger | Governance state of detected contradictions | Every entry must state evidence, boundary, and next evidentiary or regeneration test |
| Generated index/dashboard | Derived projection | Rebuildable, labelled derived, never authoritative |

A statement such as “commit X implements doctrine Y” is an Atlas interpretation. The existence, author, timestamp, and diff of commit X are Git facts. The record format must not collapse those categories.

## 6. Evidence Standings

Every reconstructed relationship uses exactly one standing:

1. **confirmed** — directly supported by a commit, pull request, doctrine entry, migration annotation, or contemporaneous repository record;
2. **corroborated_inference** — supported by at least two independent repository signals whose relationship is explicitly stated;
3. **tentative_inference** — plausible but indirectly supported;
4. **unresolved** — insufficient evidence to assert the relationship.

Only `confirmed` and `corroborated_inference` count as mapped for coverage purposes. `tentative_inference` remains open provenance debt. `unresolved` remains an explicit gap. No standing is automatically promoted.

## 7. Cohesion Records

Authoritative sidecar records live under `mem/changes/`. One record represents one meaningful capability addition, migration family, doctrine-adjacent change, or critical repair—not necessarily one commit.

Each record contains:

- stable record ID;
- title and status;
- factual Git references: commit SHA, pull request, migration paths;
- governing doctrine references;
- contradiction adjacency;
- preserved invariants;
- supersedes/superseded-by links;
- relationship evidence standing and evidence statement;
- known absences using the existing absence-kind vocabulary;
- verification commands or evidence;
- authoring and review metadata.

Records are append-only. Corrections supersede prior interpretations rather than erasing them.

Commit and pull-request metadata use minimal cross-reference fields:

- `Atlas-Decision: <mem:// URI>`
- `Atlas-Record: <stable record ID>`
- `Atlas-Contradiction: <stable contradiction ID>` when adjacent.

Trailers are navigation aids, not the authoritative cohesion record.

## 8. Migration Reconstruction

All migrations discovered at baseline time receive inventory entries keyed by their exact historical path and blob/hash evidence. Historical files are not renamed.

For each migration, reconstruction attempts to identify:

- schema purpose based on SQL content;
- introducing commit and pull request when locatable;
- governing doctrine when evidenced;
- affected registries, events, permissions, functions, and invariants;
- contradiction adjacency;
- evidence standing;
- open debt and absence kind.

The inventory is complete only when every migration in the live `supabase/migrations/` corpus has exactly one entry. At implementation start that corpus contains 63 files; the count is derived dynamically so later additions cannot be omitted. A migration is “mapped” only when its asserted causal links are confirmed or corroborated. Tentative and unresolved entries remain visible debt even though the migration is inventoried.

Migration annotations may be placed in the inventory/sidecar records; no comment-only edits are made to already-applied historical SQL merely to improve provenance.

## 9. Contradiction Ledger

### 9.1 Standing constitutional inquiries

The ledger assigns stable IDs to the seven existing load-bearing inquiries:

- domain versus console;
- job/quote/invoice/project identity;
- AI memory;
- attention;
- intent;
- subscription/interest;
- epistemic stewardship/regeneration agent.

These are standing constitutional inquiries, not defects, ordinary backlog, or automatically repayable debt. `governed_unresolved` is a valid continuing state. Compilation creates no resolution quota, deadline, pressure, or success metric. A review may deepen, split, reframe, preserve, or—only with sufficient evidence—resolve an inquiry.

The dashboard may require `uncovered = 0`, `unclassified = 0`, and `ungoverned = 0`. It must not require `governed_unresolved = 0`, rank a higher resolved count as better, or imply that continuing openness is failure.

Any additional contradiction detected during reconstruction receives its own stable ID and the same protections until classified.

### 9.2 Entry contract

Each entry contains:

- question and scope;
- current status: `standing_inquiry`, `governed_unresolved`, or `resolved_by_evidence`;
- evidence standing;
- affected doctrine, code, migrations, commits, and records;
- assumptions already embedded in implementation;
- permitted and prohibited work boundary;
- owner/steward;
- resolution evidence when and only when resolved;
- next evidentiary or regeneration test when unresolved;
- history of prior tests and reframings;
- last-reviewed baseline reference.

“Closed” at sprint level means the detected contradiction is accounted for and governed. It does not mean the underlying question has been answered.

### 9.3 Continuing regeneration

The Five-Gate Gauntlet remains the standing bar for doctrinal change: removability, regeneration, independent rediscovery, universality, and irreducible responsibility. A failed, uncertain, or partial gate determines standing; it does not create an obligation to force the candidate through.

The next review of a standing inquiry tests regeneration and new evidence rather than re-litigating an administrative preference. Relationships are evaluated across the event timeline so Atlas can preserve how reality evolves; they are not flattened into an alternating `event → relationship → event → relationship` chain.

### 9.4 Preserved layered progression

The recovered screenshot evidence preserves this seven-stage layered progression:

`Identity → Registry → Events → Relationships → Communication → Stewardship → Emergence`

The progression describes increasing systemic capability, not seven database tables or alternating record types. Its current evidentiary standing is `corroborated_inference`: the screenshots preserve an assistant-generated summary, while the originating exchange remains not locatable. The exact wording is retained without promoting it to verbatim-confirmed doctrine until the source is recovered.

This progression is distinct from the earlier learning/emergence sequence `Event → Relationship → Pattern → Knowledge → Intelligence → Wisdom`. Neither sequence may be silently substituted for the other.

### 9.5 Incubating communication boundary

Conversation-as-Graph remains a Stage Two incubation candidate, not doctrine or an implemented primitive. Subscription/Interest remains an open Policy-layer question. This audit must not promote either, create associated schema, or treat independent rediscovery alone as ratification.

The audit also creates no separate `atlas-architecture` repository. Earlier proposals for one are historical evidence only; the current repository remains the governed locus unless a future, separately authorised decision changes that boundary.

## 10. Critical-Finding Disposition

Every audit finding receives:

- stable finding ID;
- original severity and evidence;
- current reproduction status;
- disposition: `fixed`, `already_fixed`, `governed_debt`, `downgraded_with_reason`, or `not_reproducible`;
- linked repair commit/test or governing record;
- residual risk.

Critical runtime/security/data-integrity defects are repaired before baseline. The known PR #4 findings—invalid update trigger dependency, incomplete UPDATE RLS, missing grants, ignored relationship-upsert errors, and UUID/enum validation defects—must be checked against commit `8ba4111` and recorded as already fixed only when the branch diff and tests support that conclusion.

No issue is closed solely because a commit message claims it was fixed.

## 11. Validation and Dashboard

A deterministic validation command reads the authoritative inventory, cohesion records, doctrine index, contradiction ledger, and repository metadata available in the checkout.

It fails on:

- an uninventoried migration;
- duplicate stable IDs;
- broken local references;
- invalid evidence standings or statuses;
- a detected contradiction without governance fields;
- a tentative inference counted as mapped;
- a resolved contradiction without resolution evidence;
- a governed unresolved contradiction without a boundary and next evidentiary or regeneration test;
- a standing inquiry classified as debt or scored negatively merely because it remains open;
- a dashboard or validator that rewards a higher contradiction-resolution count;
- Conversation-as-Graph or Subscription/Interest promoted beyond incubation without separate ratification;
- the seven-stage layered progression represented as verbatim-confirmed doctrine while its originating exchange remains not locatable;
- a critical finding marked fixed without linked verification evidence.
- live synchronisation, an operational gateway token, or approved knowledge claims introduced by the audit;
- a capability whose implemented, enabled, exercised, and production-verified states are collapsed;
- a seed-only or legacy surface counted as current Atlas implementation;
- a baseline represented as the “Hello, World” release event.

The derived dashboard reports at minimum:

- total and inventoried migrations;
- mapped migrations by standing;
- tentative and unresolved provenance debt;
- detected, resolved, governed-unresolved, unclassified, uncovered, and ungoverned contradictions;
- critical findings by disposition;
- broken references;
- baseline commit and validation timestamp.

Generated output is labelled derived and can be deleted and regenerated without loss of authority.

## 12. Repair Flow

1. Snapshot branch identity, migration list, doctrine index, pull requests, and relevant commit evidence.
2. Reproduce or verify each critical audit finding.
3. Define and validate record schemas before authoring the retrospective corpus.
4. Inventory all migrations.
5. Reconstruct evidence links using the four standings.
6. Populate the contradiction ledger and inspect implementation assumptions.
7. Apply only evidenced critical repairs and contradiction-boundary corrections.
8. Generate the index/dashboard.
9. Run schema, reference, migration, unit, integration, lint, and build verification available to the repository.
10. Commit the baseline with semantic message and Atlas cross-references.
11. Record the baseline commit SHA in an append-only baseline attestation.

## 13. Testing Strategy

- schema tests for valid and invalid cohesion records;
- fixture tests for confirmed, corroborated, tentative, and unresolved mappings;
- coverage test proving every migration path is inventoried exactly once;
- contradiction tests proving uncovered, unclassified, and ungoverned counts are zero while governed-unresolved may remain nonzero;
- negative tests proving resolution counts do not affect baseline success;
- negative tests proving standing inquiries are not classified as debt;
- negative test proving tentative mappings do not reduce open debt;
- broken-reference and duplicate-ID tests;
- regression tests for every newly repaired implementation defect;
- existing repository test suite, lint, type-check, and production build;
- deterministic regeneration test for the dashboard/index.

Where a production behavior changes, test-driven development applies: the regression test must fail for the observed defect before the repair is written.

## 14. Failure Handling

- Missing Git evidence produces `unresolved` or an explicit absence kind, never a guessed link.
- A not-locatable originating exchange preserves corroborated screenshot wording without promotion to verbatim fact.
- Continuing doctrinal uncertainty remains governed inquiry and is never converted into debt merely to simplify reporting.
- Conflicting evidence creates or updates a contradiction entry; neither side is silently selected.
- Validator uncertainty fails closed for baseline eligibility but does not block preservation of records.
- Tool or API access gaps are recorded as evidence limitations and retried from a full checkout before final classification.
- A generated index mismatch invalidates the projection, not the authoritative records.

## 15. Baseline Acceptance Criteria

The sprint baseline is defensible only when:

- all historical migrations are inventoried;
- all detected contradictions are resolved by evidence or governed as continuing inquiries;
- uncovered, unclassified, and ungoverned contradiction counts equal zero;
- tentative provenance mappings remain open debt, while governed doctrinal inquiries do not;
- every critical finding has a verified disposition;
- authoritative records contain no broken references;
- the dashboard is reproducible from authoritative sources;
- available tests, lint, type-check, and build pass;
- the exact baseline commit SHA is attested;
- Git history was not rewritten.
- Atlas and HomeFlow remain separate and live synchronisation remains disabled;
- no operational gateway token or artificial approved claim was introduced;
- capability-state distinctions are preserved;
- legacy and seed-only surfaces were not promoted;
- the baseline is not represented as Atlas saying “Hello, World”;
- no success criterion, score, or dashboard pressures standing inquiries toward resolution;
- Conversation-as-Graph and Subscription/Interest remain incubating;
- the layered progression is preserved with corroborated—not verbatim-confirmed—standing pending source recovery.

The baseline may contain governed unresolved questions and provenance debt. It may not conceal them.
