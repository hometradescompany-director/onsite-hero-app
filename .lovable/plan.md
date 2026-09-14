# P0 Identity-Integrity Inspection — TestBrush Fixture Cohort (read-only report)

No edits or database writes were made. Everything below is either read from the
repository or from read-only queries.

## 1. What exists, and where

Importer and contract (the only fixture machinery in the repo):

- `src/modules/tenancy/ingestion/contract.ts` — record types, `TARGET_TABLE`,
  `checksumOf` (FNV-1a), `planFixtureImport` (pure planner), manifest validation.
- `src/modules/tenancy/ingestion/import.server.ts` — executor: upserts the
  organisation and `migration_batches` row by `fixture_id`, reads prior
  `migration_entity_map` rows, plans, inserts, writes ledger rows.
- `src/modules/tenancy/ingestion/import.functions.ts` — the single admin-only
  entry point (`importSyntheticFixture`), fail-closed, uses `supabaseAdmin`.
- `src/modules/tenancy/fixtures.ts` — the three registered manifests.
- Database: `resolve_or_create_property(_ex)`, `merge_customers(_source,_target)`,
  `properties.address_hash` + org-scoped unique index
  (`supabase/migrations/20260914181656_*.sql`), `migration_batches` /
  `migration_entity_map` (extended by `20260914162229_*` and `20260914163801_*`).

Searched for and **not found anywhere in repo, migrations, modules, contracts,
routes or scripts**: any UUIDv5 / deterministic-UUID generator, any namespace
constant, any TestBrush seed migration, any second resolver. The only `TBP-`
references are manifests, tests, and narrative registries
(`src/modules/saint-nick/lib/source-registry.ts`, which still records the books
as `recovered_external_not_mounted`). The earlier working scripts lived in
`/tmp/fx` and are gone from this sandbox.

## 2. Live state (queried)

Organisation `testbrush-painting`:

| cohort | n | created_at | mapped in ledger | has customer_properties | has leads |
|---|---|---|---|---|---|
| UUIDv5 | 42 | all exactly 2026-04-30 14:00:00Z | 0 | 42 | 32 |
| UUIDv4 | 42 | 2026-09-14 18:09–18:10Z | 42 (`migrated`) | 0 | 0 |

- All 42 names in the v5 cohort match a name in the v4 cohort (42/42 pairs).
- Properties: 42 rows, all UUIDv5, all created 2026-04-30 14:00:00Z.
- Downstream under this org: 58 leads, 42 customer_properties, 0 jobs,
  0 quotes, 0 invoices, 0 communications.
- Ledger for `TBP-90D-2026-05-01`: customers 42 `migrated` (targets exist,
  0 stale); properties 42 `failed`, null target, reason
  `duplicate key value violates unique constraint "properties_address_hash_uniq"`
  (the pre-fix global constraint); customer_properties 42 `needs_review`
  (`unresolved-relationship: property_id -> TBP-Pnnn is not mapped yet`);
  leads 58, quotes 58, jobs 34, invoices 34, payments 49, attachments 117,
  communications 122 — all `needs_review`, all null target; 214 `unsupported`
  (time entries).

## 3. Causal chain the evidence supports

1. An earlier, out-of-repository loader created the v5 cohort (customers,
   properties, customer_properties, leads) with a pinned timestamp and
   deterministic IDs. It wrote **no ledger rows**, so the importer has no
   knowledge of it. The generator itself is not recoverable from this repo.
2. The tracked importer ran later. Because `migration_entity_map` was empty for
   this fixture, every record planned as `insert`.
3. Customers inserted successfully — creating a **second canonical entity per
   source identity** (the 42 v4 duplicates). The importer never asks whether a
   canonical customer for that source identity already exists by any natural
   key; absence from the ledger is treated as absence from the database.
4. Properties hit the then-global `properties_address_hash_uniq` against the
   pre-existing v5 rows and failed with null targets. The unique index has since
   been made org-scoped, but the failed ledger rows were never revisited.
5. Every record whose relationship resolves through a property (and then
   everything downstream, since resolution is single-pass and in payload order)
   fell to `needs_review` with a null target — so the whole tail of the book is
   unloaded.
6. `planFixtureImport` compares only `source_id` + checksum against ledger rows.
   A ledger row whose `new_record_id` is null, or whose target row has since
   been deleted, still counts as "known", so a rerun can report
   `skip_idempotent`/`needs_review` for something that does not exist.

Not supported by evidence (left as unknowns): who ran the v5 load and with what
namespace/seed; whether v5 IDs are derived from the source IDs or from content;
whether the v5 leads carry the same source identities as the 58 ledger lead
rows (no ledger rows link them); whether the two cohorts differ in any field
beyond identity (only names were compared).

## 4. Smallest extension (proposed, not implemented)

All of it lands inside the existing importer/contract/ledger — no new table, no
new registry, no new event stream.

1. **Ledger truth check.** In `import.server.ts`, before planning, verify each
   prior ledger row: a row only contributes to `canonicalBySourceId` and to the
   idempotency set when `new_record_id` is non-null **and** the target row still
   exists. Rows failing that become `stale_mapping` and are re-planned rather
   than counted as success. `ImportResult.ok` must be false while any planned
   operation is unresolved.
2. **Resolve-before-create.** Add a per-type natural-key resolver step to the
   executor, used only when no valid ledger mapping exists:
   - property → existing `resolve_or_create_property_ex` (org-scoped
     `address_hash`), which returns `created` so an adopted row is recorded
     honestly;
   - customer → the existing duplicate logic in
     `src/modules/entity-core/lib/entities.functions.ts` (email → normalised
     phone → normalised name), scoped to the fixture organisation;
   - customer_property → existing (customer_id, property_id) edge.
   A unique, high-confidence match is **adopted**: the ledger records the
   existing canonical id with status `adopted_existing` and a stated reason.
   Ambiguous or multiple matches refuse with `needs_review` — never a second
   entity, never a silent merge.
3. **Reason-typed reconciliation.** Keep refusal-not-repair, but distinguish
   `stale_mapping`, `ambiguous_match`, `payload_changed`, `unresolved_relationship`
   so a rerun can act on the first two without a human decision and still stop
   on the last two.
4. **Dry-run mode.** `importFixture(..., { dryRun: true })` executes planning,
   ledger verification and natural-key resolution, writes nothing, and returns
   the per-record decision table. This is what the reconciliation below uses.

## 5. Focused tests (to add alongside)

In `src/modules/tenancy/__tests__/fixture-ingestion.test.ts` (fake client) plus
a corpus-replay assertion:

- ledger row with null `new_record_id` does not count as idempotent success;
- ledger row whose target has been deleted is re-planned as `stale_mapping`;
- an existing canonical customer matching on email/phone/name is adopted, and
  no insert is issued;
- an existing property with the same org-scoped `address_hash` is adopted and
  the dependent `customer_property` then resolves;
- two equally-good candidate matches refuse with `ambiguous_match`;
- adoption never crosses organisations (the DB trigger already refuses; the test
  pins the importer refusing first);
- dry-run writes nothing: zero `from(...).insert/upsert` calls;
- `ok` is false whenever any operation is unresolved.

## 6. Non-destructive dry-run reconciliation plan (42 pairs + properties/links)

Read-only, in this order, producing an evidence table before anything changes:

1. **Pair table.** For each source id, list v5 candidate and v4 duplicate with
   name/email/phone/address, field-by-field difference, and which side carries
   downstream references (today: v5 has the links and leads, v4 has none).
2. **Classify.** `identical` (adopt v5, retire v4), `v4-richer`,
   `conflicting` (needs a human decision). Expect most pairs `identical`.
3. **Property/link check.** Confirm each of the 42 fixture property source ids
   maps to exactly one existing org-scoped `address_hash` row, and each
   `TBP-CPnnn` edge already exists between the intended v5 customer and that
   property.
4. **Lead check.** Reconcile the 58 ledger lead rows against the 58 existing
   leads by source identity; report any that cannot be matched as a typed
   absence rather than reloading them.
5. **Proposed action set (output only, executed in a later authorised turn):**
   for each `identical` pair, rewrite the ledger's `new_record_id` to the v5
   canonical id with reason `adopted_existing`, then retire the v4 row through
   the existing `merge_customers(source, target)` — reuse, not a new merge path.
   Properties: flip the 42 `failed` rows to the existing canonical ids.
   Links/leads/downstream: re-run the importer in dry-run and confirm the tail
   now resolves before any real run.
6. **Rollback.** Nothing in the dry run changes state. The later execution is
   ledger-first and uses the existing merge function, so its inverse is the
   merge's own audit trail plus restoring the prior `new_record_id` values,
   which the dry-run report captures verbatim.

## 7. Still ambiguous

- The v5 generator's namespace/seed is unrecoverable from this repo; adoption
  must therefore be by natural key, not by recomputing the id.
- Whether the v5 cohort was itself authorised (it left no batch row).
- Whether v5 leads correspond 1:1 to the book's lead source ids.
- The other two books (TFP, TBM) have zero rows and zero ledger entries — they
  are unaffected, but the same resolve-before-create gap applies to them.
