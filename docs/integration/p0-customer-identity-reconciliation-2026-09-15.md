# P0 Customer Identity Reconciliation — implementation brief

**Baseline:** `main@6b8f903188d55e159da7203028791eb76ea7ed17`

**Lane intent:** close the remaining customer/source-identity reconciliation problem before Witnessed Transition work. This is an independent branch from the common synced baseline. Keep the PR open for review and cross-PR reconciliation. Do not merge Temporal Contract or Capability Binding work into this branch.

## Why this lane precedes Witness

Witnessed transitions require stable subjects. Atlas should not attach new evidence, observations or continuity to an identity that is still known to have a duplicate canonical representation. Identity integrity therefore comes first even though the PRs remain technically isolated.

## System Architect gate

### What does it own?

The existing tenancy ingestion + migration ledger own source-record-to-canonical-entity resolution. The existing customer/entity-core owns canonical customer identity and merge/archive behavior. This work must extend those paths, not create a second identity registry or reconciliation store.

### What does it know?

- organisation scope;
- `migration_batches` and `migration_entity_map`;
- current resolve-before-create logic in `src/modules/tenancy/ingestion/resolve.ts`;
- existing importer dry-run/idempotency behavior;
- canonical customer/property/customer_property rows;
- downstream customer foreign-key dependencies;
- the existing admin-only `mergeCustomers` / `public.merge_customers` path.

### What events does it emit?

No new event family. Ledger updates continue through the existing `migration.record_mapped` event trigger. Actual customer retirement/repointing, if later explicitly authorized, must reuse the existing `entity.merged` emission from `merge_customers`.

### What relationships does it maintain?

Source fixture identity → canonical customer/property/customer_property mappings in the existing ledger, plus existing normalized customer/property relationships and downstream FKs. No copied ownership fields and no parallel identity graph.

## Governing observed state

The synced baseline already contains the importer hardening: ledger-target verification, resolve-before-create, `adopted_existing`, ambiguity refusal and zero-write dry-run support.

The prior live investigation established the current TestBrush shape:

- 84 customer rows in the synthetic organisation: 42 earlier UUIDv5 rows and 42 later UUIDv4 rows;
- the earlier UUIDv5 cohort carries the established relationship/history observed during inspection, including all 42 customer-property links and all 58 leads;
- the later UUIDv4 cohort was the later importer output and had no inspected downstream dependencies;
- 40 customer pairs match exactly on normalized basic identity fields;
- 2 pairs differ because the later parsed phone value contains a literal `[no email]` suffix;
- 42 existing properties are already present; the later property ledger rows are `failed` with null targets rather than dangling UUIDs;
- 42 existing customer-property links are already present; their later ledger rows are `needs_review` with null targets;
- the UUIDv5 generation namespace/seed is not recoverable from the repository. Do **not** attempt to regenerate those UUIDs or invent a namespace.

Treat UUIDv4 → existing UUIDv5 as the current **candidate direction**, not an unconditional write rule. The implementation must prove each pair before any execution path can be enabled.

## Required first implementation

### 1. Reconciliation planner, not a second importer

Extend the existing tenancy ingestion/reconciliation code so it can produce a deterministic reconciliation plan for an already-ingested fixture.

For each source customer, classify one of:

- `adopt_existing_safe`
- `ambiguous`
- `conflict`
- `missing_source_payload`
- `already_canonical`
- `duplicate_requires_merge`
- `unresolved`

Reuse existing typed-absence vocabulary where applicable. Do not create another generic status ontology if existing migration status + typed reason can represent it.

### 2. Pair proof before merge

A customer pair may be proposed for merge only when all of the following are proven:

- same organisation;
- one-to-one source identity relationship;
- high-confidence natural-key match using existing normalization;
- no contradictory non-empty identity fields after parser contamination is separated from source truth;
- source/target are not already merged/archived incompatibly;
- target is the row carrying the established canonical relationships/history, or equivalent evidence makes the direction explicit;
- every downstream dependency that `merge_customers` can move is inventoried before execution.

The literal `[no email]` suffix is parser contamination evidence, not a license to globally strip arbitrary phone suffixes. Handle it through an explicit fixture/source normalization rule with tests and provenance.

### 3. Ledger adoption repair plan

Build a zero-write plan that can propose:

- customer source mappings repointed/adopted to the proven canonical customer with `adopted_existing` semantics;
- property source mappings adopted to the existing org-scoped address-hash property;
- customer_property source mappings adopted to the existing active edge;
- downstream fixture records resolved through the corrected canonical mapping where their source IDs permit it.

Do not re-import existing rows merely to repair the ledger.

### 4. Existing merge path only

Do not implement a second customer merge engine. Any later authorized execution must call the existing admin/staff-gated `mergeCustomers` / `public.merge_customers(source,target)` path, which already moves dependencies, archives the source and emits `entity.merged`.

The first implementation may build an execution adapter behind an explicit admin authorization boundary, but tests and the PR itself must not execute it against live TestBrush data.

### 5. Deterministic dry-run report

Add a read-only reconciliation report suitable for Sol/human review before live action. It should contain counts and opaque/canonical IDs, not unnecessary customer PII.

Report at minimum:

- proposed safe merges;
- ambiguous/conflicting pairs;
- adopted property mappings;
- adopted customer-property mappings;
- downstream records newly resolvable;
- unresolved records by typed reason;
- cross-org refusals;
- expected row/event effects if execution were authorized.

Running the same report twice against unchanged data must produce the same plan and zero writes.

## Required tests

1. valid 1:1 customer duplicate resolves toward the canonical row carrying existing relationships;
2. a pair with contradictory non-empty identity facts is refused;
3. explicit TestBrush `[no email]` parser contamination is normalized only under the bounded source rule;
4. ambiguity never becomes an automatic merge;
5. cross-organisation matching is impossible/refused;
6. already-canonical mappings remain idempotent;
7. null/stale ledger targets do not count as canonical truth;
8. existing property is adopted by org-scoped address identity without creating another property;
9. existing customer-property edge is adopted without creating another edge;
10. downstream source references resolve through the corrected canonical mapping;
11. dry-run performs zero writes and is deterministic;
12. execution code, if added, delegates to the existing merge path rather than duplicating it;
13. no live TestBrush customer/property/ledger rows are changed by tests;
14. focused tenancy/entity-core tests and typecheck pass.

## Scope exclusions

- No live merge/archive/delete/repoint of TestBrush rows in this PR launch.
- No UUIDv5 namespace invention or UUID regeneration.
- No fixture purge or destructive reset.
- No new customer registry, identity graph, merge table or event family.
- No Temporal Contract changes.
- No Interaction Session / Twilio / Field Witness build.
- No Capability ↔ Implementation Binding changes.
- No Witnessed Transition Envelope runtime promotion.

## Review output expected

Leave the PR open after the first implementation pass and report exact files changed, tests, dry-run classification counts if a fixture payload is available, typed absences if it is not, any migration risk, and whether the implementation is safe to reconcile with the other open architectural lanes.
