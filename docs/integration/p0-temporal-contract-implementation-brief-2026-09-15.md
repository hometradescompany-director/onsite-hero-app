# P0 Temporal Contract — implementation brief

**Baseline:** `main@6b8f903188d55e159da7203028791eb76ea7ed17`

**Lane intent:** independent architectural implementation lane. Keep this PR open while other non-clashing lanes proceed. Do not merge identity-reconciliation work into this branch.

## System Architect gate

### What does it own?

Temporal semantics and shared interpretation rules for time-bearing Atlas facts. It does **not** own a new clock registry, a new event store, or domain truth already owned by existing registries.

### What does it know?

Existing Atlas Time primitive; event `occurred_at`; observation `observed_at`; validity/effectivity windows such as `valid_from` / `valid_to` and `effective_from` / `effective_to`; database row `created_at` / `updated_at`; fixture source period/timezone metadata; current importer provenance.

### What events does it emit?

None merely for possessing a temporal contract. Existing domain/event emitters continue to emit their established events. If implementation discovers a required state transition, search existing event names first and reuse them rather than inventing a temporal event family.

### What relationships does it maintain?

No new persistent relationship graph. The contract annotates or normalises existing facts/events/relationships with explicit temporal meaning.

## Governing invariants

1. **No `Clock` registry or ninth primitive.** `Time` already exists in the Atlas primitive set.
2. `created_at` means physical/system row creation time only. Never overload it with represented-world/source time.
3. Distinguish at least:
   - **valid/effective time** — when the represented-world fact is true;
   - **knowledge/observation time** — when Atlas learned, witnessed, accepted, or observed it;
   - **system time** — when the database/version was physically written.
4. A date-only source is not a midnight event. Preserve `time_precision` and source timezone rather than manufacturing false precision.
5. Preserve existing domain names where they are already semantically correct (`occurred_at`, `observed_at`, `valid_from`, `effective_from`). The shared contract should unify meaning, not rename the whole repository.
6. No parallel event store, no temporal registry, no duplicate storage.
7. Historical source time and current knowledge time may legitimately differ by months or years. That distinction must survive imports and projections.
8. Keep this lane independent from the current customer duplicate reconciliation. It may touch fixture/importer temporal handling, but must not merge/archive/repoint the 42 customer pairs.

## Existing evidence to search before coding

Search current `main` in `src/modules`, `src/contracts`, routes, and migrations for at least:

- `src/atlas/core.ts` — `Time` primitive.
- `src/routes/api/public/v1/events.ts` — established separation of `occurred_at` from DB creation time and stable event idempotency.
- `src/modules/steward/AUDIT.md` — existing doctrine that `occurred_at` is underlying fact time, including historical imports.
- `customer_properties` schema/types — `valid_from`, `valid_to`, `created_at`, `updated_at`.
- `entity_attributes`, relationship/cost history — `effective_from`, `effective_to`.
- observer/watch/heartbeat code — `observed_at` / `last_observed_at`.
- current Campaign 1 fixture ingestion (`src/modules/tenancy/ingestion/*`) and fixture manifest timezone/period fields.
- current migrations before adding any new migration.

Also search explicitly for `known_at`, `ingested_at`, `time_precision`, and `source_timezone`. A retrieval miss is a typed absence, not permission to create duplicate machinery without checking nearby concepts.

## Required first implementation

### 1. Shared temporal vocabulary / contract

Extend an existing contracts/types surface if one already owns cross-cutting contracts; otherwise add the smallest bounded temporal contract under the existing Time/contract architecture.

It should make the following concepts explicit and typed:

- `TimePrecision`: at minimum `instant | minute | hour | day | month | year | unknown` (use existing vocabulary if present).
- source timezone / zone identifier when a source is local-calendar based.
- valid/effective interval semantics.
- observed/known time semantics.
- system write time semantics.

Do not force every record to carry every field. The contract must support partial envelopes and typed absence.

### 2. Source-time normalisation helpers

Provide pure, well-tested helpers that can accept source values such as:

- full timestamp with offset;
- local timestamp plus source timezone;
- date-only source value;
- missing/unknown source time.

For date-only values, preserve `time_precision = day` and the source timezone. Do not claim the fact occurred exactly at midnight.

### 3. Fixture/import seam correction

In the Campaign 1 fixture ingestion path, stop using source-world timestamps as database `created_at` values.

For the canonical example:

- represented-world date: `2026-05-01`
- source timezone: `Australia/Brisbane`
- precision: `day`
- Atlas learns/imports it later

Expected semantic result:

- `valid_from` / `occurred_at` / equivalent domain field: source-world value according to the target table's semantics;
- `source_timezone = Australia/Brisbane` where persisted by an existing/proper bounded surface;
- `time_precision = day` where persisted by an existing/proper bounded surface;
- `known_at` / `observed_at` / equivalent: actual Atlas intake/observation time where the target fact model owns it;
- `created_at`: actual insert/system time.

Do **not** mutate the current TestBrush production rows in this first implementation lane. Add migration/schema support and importer behavior/tests only unless a migration is provably metadata-only and safe.

### 4. Relationship time semantics

Do not redesign all relationships. Reconcile existing terms:

- `customer_properties.valid_from/valid_to` are represented-world relationship validity.
- relationship/attribute/cost `effective_from/effective_to` are represented-world effectivity.
- `entity_relationships.created_at` remains system creation time unless a forward migration adds an explicit validity interval for a demonstrated current need.

If adding relationship validity to `entity_relationships`, justify it with existing callers and tests. Do not do it merely for symmetry.

### 5. Projections and API compatibility

Existing public APIs must remain backward-compatible unless the current contract explicitly permits an additive version. Additive metadata is preferred. Do not silently reinterpret fields consumed by HomeFlow or other products.

## Required tests

At minimum:

1. date-only `2026-05-01` in `Australia/Brisbane` retains `day` precision and is not represented as a precise midnight occurrence;
2. timestamp with explicit offset preserves instant semantics;
3. `occurred_at` / represented-world time and `created_at` / system time remain distinct;
4. historical import can have source-world time months before knowledge/system time;
5. missing timezone/precision yields explicit typed absence/unknown, not invented certainty;
6. current event API behavior remains valid and idempotent;
7. existing `valid_from/valid_to` and `effective_from/effective_to` consumers keep their semantics;
8. Campaign 1 fixture importer no longer writes source period values into DB `created_at`;
9. no test or migration touches/merges/archives the 42 duplicate TestBrush customer pairs;
10. typecheck and focused temporal/tenancy/event suites pass.

## Scope exclusions

- No customer identity reconciliation in this PR.
- No polymorphic isolation redesign (already hardened on baseline).
- No Interaction Session / Twilio / Field Witness build.
- No Capability ↔ Implementation binding work.
- No Witnessed Transition Envelope runtime promotion.
- No Clock registry.
- No UI redesign.

## Review output expected

When the first implementation pass is complete, leave the PR open and report:

- exact files/migrations changed;
- which existing temporal concepts were reused;
- any migration risk;
- tests/typecheck;
- any conflict with the other open architectural lanes;
- remaining typed absences or ambiguities;
- whether the PR can merge independently or should wait for another lane.
